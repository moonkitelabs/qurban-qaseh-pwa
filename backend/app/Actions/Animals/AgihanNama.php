<?php

namespace App\Actions\Animals;

use App\Exceptions\ApiException;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\DistributionReport;
use App\Models\MediaItem;
use App\Models\Programme;
use App\Models\RetiredTag;
use App\Models\StatusEvent;
use App\Presenters\OpsPresenter;
use App\Services\Allocator;
use App\Services\AuditLogger;
use App\Services\BookingMailer;
use App\Support\Actor;
use Closure;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Agihan nama (§3.8): the Penganjur adjusts the automatic allocation until a cow is slaughtered.
 * Lembu only, same programme. Each change runs in one transaction with the programme row locked (the same lock
 * payment allocation takes), recounts the cows, adds an `agihan_dikemas_kini` event per booking, writes the audit
 * log, and emails each affected payer once. Port of frontend/src/api/mock/animals.ts.
 */
class AgihanNama
{
    private const LOCKED = ['disembelih', 'diagihkan'];

    /** @var array<string, list<array{0: string, 1: string}>> booking ref => [name, "C-013 bhg 7 → C-012 bhg 3"] */
    private array $lines = [];

    /** @var array<string, Animal> */
    private array $touched = [];

    public function __construct(private AuditLogger $audit, private BookingMailer $mailer, private Allocator $allocator) {}

    public function view(string $tag): array
    {
        $a = $this->animal($tag);
        $targets = $this->openCows($a->programme_id)->reject(fn (Animal $x) => $x->id === $a->id)->values()
            ->map(function (Animal $x) {
                $filled = count($this->allocator->takenShares($x));

                return ['tag' => $x->tag, 'status' => $x->status, 'shares_filled' => $filled, 'free' => 7 - $filled, 'swappable' => count($this->swappableOn($x))];
            })->all();
        $slots = $this->slots($a);
        $used = MediaItem::query()->where('animal_id', $a->id)->exists() || $this->inReport($a);

        return ['animal' => OpsPresenter::animalRow($a), 'slots' => $slots, 'locked' => $this->isLocked($a), 'targets' => $targets,
            'deletable' => ! $slots && ! $this->isLocked($a) && ! $used];
    }

    /** One bahagian name to the lowest free share of another cow. */
    public function move(string $ref, int $index, string $toTag): array
    {
        return $this->run(function () use ($ref, $index, $toTag) {
            [$b, $p, $from] = $this->participant($ref, $index);
            $this->assertMovable($from);
            if ($b->package_type === 'seekor_lembu') {
                throw ApiException::validation([], 'Nama tempahan seekor lembu dipindah bersama. Gunakan "Pindah seluruh tempahan".');
            }
            $to = $this->target($toTag, $from->programme_id);
            if ($to->id === $from->id) {
                throw ApiException::validation([], 'Pilih haiwan lain.');
            }
            $no = Allocator::lowestFreeShare($this->allocator->takenShares($to));
            if ($no === null) {
                throw ApiException::conflict("{$to->tag} sudah penuh (7/7). Gunakan \"Tukar\" untuk menukar dua nama.");
            }
            $this->place($b, $p, $from, $to, $no);

            return "Pindah nama {$from->tag} → {$to->tag}";
        });
    }

    /** Two bahagian names on different cows of the same programme trade tag and share number. */
    public function swap(string $refA, int $indexA, string $refB, int $indexB): array
    {
        return $this->run(function () use ($refA, $indexA, $refB, $indexB) {
            [$xb, $xp, $xa] = $this->participant($refA, $indexA);
            [$yb, $yp, $ya] = $this->participant($refB, $indexB);
            $this->assertMovable($xa);
            $this->assertMovable($ya);
            if ($xa->id === $ya->id) {
                throw ApiException::validation([], 'Kedua-dua nama pada haiwan yang sama.');
            }
            if ($xa->programme_id !== $ya->programme_id) {
                throw ApiException::validation([], 'Haiwan dalam program berlainan.');
            }
            if ($xb->package_type === 'seekor_lembu' || $yb->package_type === 'seekor_lembu') {
                throw ApiException::validation([], 'Nama tempahan seekor lembu tidak boleh ditukar seorang-seorang.');
            }
            $xn = (int) $xp->share_no;
            $yn = (int) $yp->share_no;
            // Free the first slot before taking the second, for the unique (animal, share) index.
            $xp->update(['animal_id' => null, 'share_no' => null]);
            $this->place($yb, $yp, $ya, $xa, $xn);
            $xp->share_no = $xn;
            $this->place($xb, $xp, $xa, $ya, $yn);

            return "Tukar nama {$xa->tag} ⇄ {$ya->tag}";
        });
    }

    /**
     * Every name of a booking onto one cow: free shares first, then one-name bahagian bookings on it trade
     * places with the booking's other names. A whole-cow booking needs an empty cow.
     */
    public function moveBooking(string $ref, string $toTag): array
    {
        return $this->run(function () use ($ref, $toTag) {
            $b = Booking::query()->find(strtoupper($ref));
            if (! $b || $b->status !== 'dibayar' || $b->package_type === 'kambing') {
                throw ApiException::notFound('Tempahan lembu yang dibayar tidak dijumpai.');
            }
            $to = $this->target($toTag, $b->programme_id);
            $moving = $b->participants()->orderBy('position')->get()->filter(fn (BookingParticipant $p) => $p->animal_id !== null && $p->animal_id !== $to->id)->values();
            if ($moving->isEmpty()) {
                throw ApiException::validation([], "Semua nama sudah pada {$to->tag}.");
            }
            foreach ($moving as $p) {
                $this->assertMovable($this->animalById((string) $p->animal_id));
            }
            $taken = $this->allocator->takenShares($to);
            if ($b->package_type === 'seekor_lembu' && $taken) {
                throw ApiException::conflict("Tempahan seekor lembu perlukan lembu yang kosong. {$to->tag} sudah ada nama.");
            }
            $free = 7 - count($taken);
            $swaps = array_values(array_filter($this->swappableOn($to), fn (Booking $x) => $x->ref !== $b->ref));
            if ($free + count($swaps) < $moving->count()) {
                throw ApiException::conflict("{$to->tag} tidak cukup ruang: {$free} bahagian kosong dan ".count($swaps)." nama boleh ditukar; tempahan ini perlukan {$moving->count()}.");
            }
            foreach ($moving as $p) {
                $from = $this->animalById((string) $p->animal_id);
                $no = Allocator::lowestFreeShare($this->allocator->takenShares($to));
                if ($no !== null) {
                    $this->place($b, $p, $from, $to, $no);

                    continue;
                }
                /** @var Booking $other */
                $other = array_shift($swaps);
                /** @var BookingParticipant $q */
                $q = $other->participants()->firstOrFail();
                $this->lines[$b->ref] ??= []; // the booking being moved is listed first, as in the mock
                $pNo = (int) $p->share_no;
                $qNo = (int) $q->share_no;
                $p->update(['animal_id' => null, 'share_no' => null]);
                $this->place($other, $q, $to, $from, $pNo);
                $p->share_no = $pNo;
                $this->place($b, $p, $from, $to, $qNo);
            }

            return "Satukan tempahan {$b->ref} pada {$to->tag}";
        });
    }

    /** Every name leaves: bahagian to the oldest open cows (lowest free share), a whole-cow booking to a new cow. */
    public function empty(string $tag): array
    {
        return $this->run(function () use ($tag) {
            $a = $this->animal($tag);
            $this->assertMovable($a);
            $slots = $this->slots($a);
            if (! $slots) {
                throw ApiException::validation([], "{$a->tag} tiada nama.");
            }
            /** @var Programme $prg */
            $prg = Programme::query()->findOrFail($a->programme_id);
            /** @var array<string, Animal> $wholeCows */
            $wholeCows = [];
            foreach ($slots as $sl) {
                /** @var Booking $b */
                $b = Booking::query()->findOrFail($sl['booking_ref']);
                /** @var BookingParticipant $p */
                $p = $b->participants()->where('position', $sl['index'])->firstOrFail();
                if ($b->package_type === 'seekor_lembu') {
                    $to = $wholeCows[$b->ref] ??= $this->allocator->newAnimal($prg, 'lembu');
                } else {
                    $reserved = array_map(fn (Animal $x) => $x->id, $wholeCows);
                    $to = $this->openCows($a->programme_id)
                        ->first(fn (Animal $x) => $x->id !== $a->id && ! in_array($x->id, $reserved, true) && count($this->allocator->takenShares($x)) < 7)
                        ?? $this->allocator->newAnimal($prg, 'lembu');
                }
                $no = (int) Allocator::lowestFreeShare($this->allocator->takenShares($to));
                $this->place($b, $p, $a, $to, $no);
            }

            return "Kosongkan {$a->tag}";
        });
    }

    /** Only with no names, no media and no report, and not slaughtered; the tag is retired. */
    public function delete(string $tag): void
    {
        DB::transaction(function () use ($tag) {
            $a = $this->animal($tag);
            Programme::query()->lockForUpdate()->findOrFail($a->programme_id);
            if ($this->isLocked($a)) {
                throw ApiException::conflict("{$a->tag} telah disembelih dan tidak boleh dipadam.");
            }
            if ($this->allocator->takenShares($a)) {
                throw ApiException::conflict("{$a->tag} masih ada nama. Kosongkan dahulu.");
            }
            if (MediaItem::query()->where('animal_id', $a->id)->exists() || $this->inReport($a)) {
                throw ApiException::conflict("{$a->tag} ada media atau laporan dan tidak boleh dipadam.");
            }
            RetiredTag::query()->create(['programme_id' => $a->programme_id, 'tag' => $a->tag]);
            $title = (string) Programme::query()->whereKey($a->programme_id)->value('title');
            $a->delete();
            $this->audit->record("Padam haiwan {$a->tag}", $title);
        });
    }

    // ---------- internals ----------

    /** @param Closure(): string $change returns the audit action */
    private function run(Closure $change): array
    {
        $this->lines = [];
        $this->touched = [];
        $result = DB::transaction(function () use ($change) {
            $what = $change();
            foreach ($this->touched as $a) {
                $this->recount($a);
            }
            $at = now();
            foreach ($this->lines as $ref => $lines) {
                StatusEvent::query()->create(['subject_type' => 'booking', 'subject_id' => $ref, 'status' => 'agihan_dikemas_kini',
                    'actor' => Actor::name(), 'note' => implode('; ', array_map(fn ($l) => "{$l[0]}: {$l[1]}", $lines)), 'at' => $at]);
            }
            $all = array_merge(...array_values($this->lines) ?: [[]]);
            $this->audit->record($what, implode('; ', array_map(fn ($l) => "{$l[0]}: {$l[1]}", $all)) ?: 'Tiada perubahan');

            return $this->lines;
        });
        foreach ($result as $ref => $lines) {
            $this->mailer->allocationChanged(Booking::query()->findOrFail($ref), $lines);
        }

        return ['changed_bookings' => array_keys($result), 'emails_sent' => count($result)];
    }

    private function place(Booking $b, BookingParticipant $p, Animal $from, Animal $to, int $no): void
    {
        $fromNo = $p->share_no;
        $p->update(['animal_id' => $to->id, 'share_no' => $no]);
        $this->lines[$b->ref][] = [$p->name, "{$from->tag} bhg ".($fromNo ?? '-')." → {$to->tag} bhg {$no}"];
        $this->touched[$from->id] = $from;
        $this->touched[$to->id] = $to;
    }

    /** Shares filled = names on it; an unslaughtered cow is penuh at 7, else mengisi. */
    private function recount(Animal $a): void
    {
        $a->refresh();
        $a->shares_filled = count($this->allocator->takenShares($a));
        if (! $this->isLocked($a)) {
            $a->status = $a->shares_filled >= ($a->type === 'lembu' ? 7 : 1) ? 'penuh' : 'mengisi';
        }
        $a->save();
    }

    /** @return array{0: Booking, 1: BookingParticipant, 2: Animal} */
    private function participant(string $ref, int $index): array
    {
        $b = Booking::query()->find(strtoupper($ref));
        $p = $b?->participants()->where('position', $index)->first();
        if (! $b || ! $p || $b->status !== 'dibayar' || $p->animal_id === null) {
            throw ApiException::notFound('Nama peserta tidak dijumpai pada mana-mana haiwan.');
        }
        Programme::query()->lockForUpdate()->findOrFail($b->programme_id);

        return [$b, $p, $this->animalById($p->animal_id)];
    }

    private function animal(string $tag): Animal
    {
        $a = Animal::query()->where('tag', strtoupper($tag))->first();
        if (! $a) {
            throw ApiException::notFound("Haiwan {$tag} tidak dijumpai.");
        }

        return $a;
    }

    private function animalById(string $id): Animal
    {
        return Animal::query()->findOrFail($id);
    }

    private function target(string $tag, string $programmeId): Animal
    {
        Programme::query()->lockForUpdate()->findOrFail($programmeId);
        $t = $this->animal($tag);
        $this->assertMovable($t);
        if ($t->programme_id !== $programmeId) {
            throw ApiException::validation([], "{$t->tag} dalam program lain.");
        }

        return $t;
    }

    private function assertMovable(Animal $a): void
    {
        if ($this->isLocked($a)) {
            throw ApiException::conflict("{$a->tag} telah disembelih. Nama tidak boleh dipindah selepas lafaz.");
        }
        if ($a->type !== 'lembu') {
            throw ApiException::validation([], 'Agihan nama hanya untuk lembu.');
        }
    }

    private function isLocked(Animal $a): bool
    {
        return in_array($a->status, self::LOCKED, true);
    }

    /** @return Collection<int, Animal> open cows of the programme, oldest first */
    private function openCows(string $programmeId): Collection
    {
        return Animal::query()->where('programme_id', $programmeId)->where('type', 'lembu')->whereIn('status', ['mengisi', 'penuh'])
            ->orderBy('created_at')->orderBy('tag')->get();
    }

    /** One-name bahagian bookings on the cow: swapping them never splits a booking. @return list<Booking> */
    private function swappableOn(Animal $a): array
    {
        return Booking::query()->where('status', 'dibayar')->where('package_type', 'bahagian_lembu')
            ->whereHas('participants', fn ($q) => $q->where('animal_id', $a->id))
            ->withCount('participants')->orderBy('created_at')->get()
            ->filter(fn (Booking $b) => (int) $b->getAttribute('participants_count') === 1)->values()->all();
    }

    /** @return list<array<string, mixed>> */
    private function slots(Animal $a): array
    {
        $parts = BookingParticipant::query()->where('animal_id', $a->id)->whereHas('booking', fn ($q) => $q->where('status', 'dibayar'))
            ->with('booking.participants.animal')->orderBy('share_no')->get();

        return $parts->map(function (BookingParticipant $p) use ($a) {
            $b = $p->booking;
            $other = $b->participants->map(fn (BookingParticipant $x) => $x->animal_id === null ? null : $x->animal->tag)
                ->filter(fn ($t) => $t !== null && $t !== $a->tag)->unique()->values()->all();

            return ['booking_ref' => $b->ref, 'index' => $p->position, 'share_no' => (int) $p->share_no, 'name' => $p->name,
                'package_type' => $b->package_type, 'other_tags' => $other, 'booking_size' => $b->participants->count()];
        })->values()->all();
    }

    private function inReport(Animal $a): bool
    {
        return DistributionReport::query()->whereJsonContains('animal_tags', $a->tag)->exists();
    }
}
