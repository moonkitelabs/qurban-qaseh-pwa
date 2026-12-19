<?php

namespace App\Services;

use App\Models\Animal;
use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\Programme;
use App\Models\RetiredTag;

/**
 * Allocation on payment (docs/api-contract.md §3.4, frontend/src/lib/allocation.ts):
 * bahagian names fill the oldest `mengisi` cow up to 7, each taking the lowest free share number on that cow;
 * a whole-cow booking gets a new cow; each goat is its own animal. New tags = highest issued (incl. retired) + 1.
 * Call inside a transaction: the programme row is locked so concurrent payments allocate one at a time.
 */
class Allocator
{
    /** @return list<string> tags the booking's names were placed on */
    public function allocate(Booking $booking): array
    {
        /** @var Programme $programme */
        $programme = Programme::query()->lockForUpdate()->findOrFail($booking->programme_id);
        $participants = $booking->participants()->orderBy('position')->get();
        $tags = [];

        if ($booking->package_type === 'kambing') {
            foreach ($participants as $pt) {
                $goat = $this->newAnimal($programme, 'kambing');
                $goat->update(['shares_filled' => 1, 'status' => 'penuh']);
                $pt->update(['animal_id' => $goat->id, 'share_no' => 1]);
                $tags[] = $goat->tag;
            }

            return array_values(array_unique($tags));
        }

        if ($booking->package_type === 'seekor_lembu') {
            $cow = $this->newAnimal($programme, 'lembu');
            foreach ($participants->values() as $i => $pt) {
                $pt->update(['animal_id' => $cow->id, 'share_no' => $i + 1]);
            }
            $filled = min(7, $participants->count());
            $cow->update(['shares_filled' => $filled, 'status' => $filled >= 7 ? 'penuh' : 'mengisi']);

            return [$cow->tag];
        }

        foreach ($participants as $pt) {
            /** @var Animal|null $cow */
            $cow = Animal::query()->where('programme_id', $programme->id)->where('type', 'lembu')
                ->where('status', 'mengisi')->where('shares_filled', '<', 7)
                ->orderBy('created_at')->orderBy('tag')->lockForUpdate()->first();
            $cow ??= $this->newAnimal($programme, 'lembu');
            $shareNo = self::lowestFreeShare($this->takenShares($cow)) ?? $cow->shares_filled + 1;
            $pt->update(['animal_id' => $cow->id, 'share_no' => $shareNo]);
            $cow->shares_filled++;
            if ($cow->shares_filled >= 7) {
                $cow->status = 'penuh';
            }
            $cow->save();
            $tags[] = $cow->tag;
        }

        return array_values(array_unique($tags));
    }

    /** @return list<int> */
    public function takenShares(Animal $animal): array
    {
        return BookingParticipant::query()->where('animal_id', $animal->id)->whereNotNull('share_no')
            ->pluck('share_no')->map(fn ($n) => (int) $n)->all();
    }

    /** @param list<int> $taken */
    public static function lowestFreeShare(array $taken): ?int
    {
        for ($n = 1; $n <= 7; $n++) {
            if (! in_array($n, $taken, true)) {
                return $n;
            }
        }

        return null;
    }

    public static function prefixFor(Programme $p, string $type): string
    {
        return $type === 'lembu' ? $p->tag_prefix : rtrim($p->tag_prefix, '-').'G-';
    }

    /** Highest number issued with this prefix (animals and retired tags) + 1, zero-padded to 3. */
    public function nextTag(Programme $p, string $type): string
    {
        $prefix = self::prefixFor($p, $type);
        $like = str_replace(['%', '_'], ['\%', '\_'], $prefix).'%';
        $tags = Animal::query()->where('tag', 'like', $like)->pluck('tag')
            ->merge(RetiredTag::query()->where('tag', 'like', $like)->pluck('tag'));
        $max = 0;
        foreach ($tags as $tag) {
            $rest = substr((string) $tag, strlen($prefix));
            if (ctype_digit($rest)) {
                $max = max($max, (int) $rest);
            }
        }

        return $prefix.str_pad((string) ($max + 1), 3, '0', STR_PAD_LEFT);
    }

    public function newAnimal(Programme $p, string $type): Animal
    {
        $start = $p->slaughter_start;
        $end = $p->slaughter_end;
        $days = $start && $end ? max(1, (int) $start->diffInDays($end) + 1) : 1;
        $count = Animal::query()->where('programme_id', $p->id)->count();
        $day = $start?->copy()->addDays(intdiv($count, 12) % $days);

        return Animal::query()->create([
            'programme_id' => $p->id, 'tag' => $this->nextTag($p, $type), 'type' => $type, 'shares_filled' => 0,
            'status' => 'mengisi', 'implementer_id' => $p->implementer_id, 'slaughter_day' => $day?->toDateString(),
        ]);
    }
}
