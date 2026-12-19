<?php

namespace App\Presenters;

use App\Models\Animal;
use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\DistributionReport;
use App\Models\MediaItem;
use App\Models\StatusEvent;
use App\Support\Fmt;
use App\Support\Text;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/** `BookingStatusView` (status page, Tempahan saya, emails); port of statusView() in frontend/src/api/mock/_util.ts. */
final class StatusPresenter
{
    public static function view(Booking $b): array
    {
        $b->loadMissing(['programme.implementer', 'participants.animal']);
        $p = $b->programme;
        $participants = $b->participants;
        /** @var Collection<int, Animal> $animals */
        $animals = $participants->map(fn (BookingParticipant $pt) => $pt->animal_id === null ? null : $pt->animal)
            ->filter()->unique('id')->values();
        $tags = $animals->pluck('tag')->all();
        $paid = $b->status === 'dibayar';
        $allSlaughtered = $paid && $animals->isNotEmpty() && $animals->every(fn (Animal $a) => in_array($a->status, ['disembelih', 'diagihkan'], true));
        $allDistributed = $paid && $animals->isNotEmpty() && $animals->every(fn (Animal $a) => $a->status === 'diagihkan');

        $eventAt = function (string $status) use ($animals): ?string {
            $at = StatusEvent::query()->where('subject_type', 'animal')->whereIn('subject_id', $animals->pluck('tag'))
                ->where('status', $status)->max('at');

            return $at ? Carbon::parse($at)->toIso8601String() : null;
        };

        $reviewed = DistributionReport::query()->where('programme_id', $p->id)->where('reviewed', true)->orderBy('date')->get();
        $reports = $reviewed->filter(fn (DistributionReport $r) => array_intersect($r->animal_tags ?? [], $tags) !== [])->values();
        if ($reports->isEmpty() && $allDistributed) {
            $reports = $reviewed;
        }

        $animalLine = $animals->map(fn (Animal $a) => ($a->type === 'lembu' ? 'Lembu' : 'Kambing').' '.$a->tag
            .($a->type === 'lembu' ? ' · '.$a->shares_filled.'/7 '.($a->shares_filled >= 7 ? 'penuh' : 'terisi') : ''))->implode(' · ');
        $overall = ! $paid ? $b->status : ($allDistributed ? 'diagihkan' : ($allSlaughtered ? 'disembelih' : ($animals->isNotEmpty() ? 'diagih' : 'dibayar')));
        $media = MediaItem::query()->whereIn('animal_id', $animals->pluck('id'))->where('state', 'dimuat_naik')->orderBy('created_at')->get()->groupBy('animal_id');
        $paidAt = $b->paid_at?->toIso8601String();

        return [
            'ref' => $b->ref,
            'status_path' => Text::statusPath($b->ref, $b->token),
            'programme' => [
                'title' => $p->title, 'country' => $p->country, 'season' => $p->season,
                'slaughter_start' => $p->slaughter_start?->toDateString(), 'slaughter_end' => $p->slaughter_end?->toDateString(), 'slug' => $p->slug,
            ],
            'implementer_name' => $p->implementer_id === null ? '' : $p->implementer->name,
            'package_type' => $b->package_type,
            'quantity' => $b->quantity,
            'amount_sen' => $b->amount_sen,
            'booked_by_first_name' => Text::firstName($b->payer_name),
            'participants' => $participants->map(fn (BookingParticipant $pt) => [
                'name' => $pt->name, 'animal_tag' => $pt->animal_id === null ? null : $pt->animal->tag, 'share_no' => $pt->share_no,
            ])->all(),
            'status' => $b->status,
            'overall' => $overall,
            'payment_method' => $b->payment_method,
            'fpx_bank' => $b->fpx_bank,
            'paid_at' => $paidAt,
            'created_at' => $b->created_at->toIso8601String(),
            'timeline' => [
                ['key' => 'dibayar', 'label' => 'Bayaran diterima', 'detail' => $paid ? $b->payment_method.($b->fpx_bank ? " · {$b->fpx_bank}" : '').' · '.Text::PACKAGE_SHORT[$b->package_type] : null, 'at' => $paidAt, 'done' => $paid],
                ['key' => 'diagih', 'label' => 'Diagih ke haiwan', 'detail' => $animals->isNotEmpty() ? $animalLine : null, 'at' => $animals->isNotEmpty() ? $paidAt : null, 'done' => $paid && $animals->isNotEmpty()],
                ['key' => 'disembelih', 'label' => 'Disembelih', 'detail' => $allSlaughtered ? 'Video & foto tersedia' : 'Dijadualkan '.Fmt::date($p->slaughter_start), 'at' => $allSlaughtered ? $eventAt('disembelih') : null, 'done' => $allSlaughtered],
                ['key' => 'diagihkan', 'label' => 'Diagihkan', 'detail' => $allDistributed ? ($reports->first()->location ?? 'Laporan agihan sedang disemak') : null, 'at' => $allDistributed ? $eventAt('diagihkan') : null, 'done' => $allDistributed],
            ],
            'animals' => $animals->map(fn (Animal $a) => [
                'tag' => $a->tag, 'type' => $a->type, 'shares_filled' => $a->shares_filled, 'status' => $a->status,
                'media' => ($media[$a->id] ?? collect())->map(fn (MediaItem $m) => FieldPresenter::media($m, $a->tag))->values()->all(),
            ])->all(),
            'reports' => $reports->map(fn (DistributionReport $r) => FieldPresenter::report($r))->all(),
            'certificates' => $participants->values()->map(fn (BookingParticipant $pt, int $i) => [
                'n' => $i + 1, 'name' => $pt->name, 'animal_tag' => $pt->animal_id === null ? null : $pt->animal->tag,
                'share_no' => $pt->share_no, 'available' => $allSlaughtered,
            ])->all(),
        ];
    }
}
