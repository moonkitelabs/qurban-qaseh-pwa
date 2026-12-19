<?php

namespace App\Presenters;

use App\Models\Agent;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\Commission;
use App\Models\CommissionPayout;
use App\Models\DistributionReport;
use App\Models\Implementer;
use App\Models\MediaItem;
use App\Models\Payment;
use App\Models\StatusEvent;
use App\Services\AgentStats;
use App\Support\Money;

/** Penganjur and Admin views (frontend/src/api/types.ts): bookings, animals, implementers, reports, payouts. */
final class OpsPresenter
{
    public static function booking(Booking $b): array
    {
        $b->loadMissing(['participants.animal', 'customer']);

        return [
            'ref' => $b->ref, 'token' => $b->token, 'customer_id' => $b->customer_id, 'programme_id' => $b->programme_id,
            'package_type' => $b->package_type, 'quantity' => $b->quantity,
            'participants' => $b->participants->map(fn (BookingParticipant $p) => [
                'name' => $p->name, 'animal_tag' => $p->animal_id === null ? null : $p->animal->tag, 'share_no' => $p->share_no,
            ])->all(),
            'amount_sen' => $b->amount_sen, 'payer' => ['name' => $b->payer_name, 'phone' => $b->payer_phone, 'email' => $b->payer_email],
            'source' => $b->source, 'agent_code' => $b->agent_code, 'payment_method' => $b->payment_method, 'fpx_bank' => $b->fpx_bank,
            'status' => $b->status, 'created_at' => $b->created_at->toIso8601String(), 'expires_at' => $b->expires_at?->toIso8601String(),
            'paid_at' => $b->paid_at?->toIso8601String(), 'refunded_at' => $b->refunded_at?->toIso8601String(),
        ];
    }

    /** @param array<string, string> $titles programme id => title */
    public static function bookingRow(Booking $b, array $titles, ?Commission $c): array
    {
        $cu = $b->customer;

        return [...self::booking($b),
            'customer_name' => $cu->name ?? $b->payer_name, 'customer_email' => $cu->email ?? $b->payer_email,
            'customer_phone' => $cu->phone ?? $b->payer_phone, 'programme_title' => $titles[$b->programme_id] ?? '',
            'commission_sen' => $c && $c->status !== 'ditarik_balik' ? $c->amount_sen : null,
        ];
    }

    public static function event(StatusEvent $e): array
    {
        return ['id' => $e->id, 'subject_type' => $e->subject_type, 'subject_id' => $e->subject_id, 'status' => $e->status,
            'at' => $e->at?->toIso8601String(), 'by' => $e->actor] + ($e->note !== null ? ['note' => $e->note] : []);
    }

    public static function payment(Payment $p): array
    {
        return ['id' => $p->id, 'booking_ref' => $p->booking_ref, 'amount_sen' => $p->amount_sen, 'method' => $p->method, 'bank' => $p->bank,
            'gateway_ref' => (string) $p->gateway_ref, 'created_at' => $p->created_at->toIso8601String(), 'status' => $p->status];
    }

    public static function commission(Commission $c, string $agentCode): array
    {
        return ['id' => $c->id, 'booking_ref' => $c->booking_ref, 'agent_code' => $agentCode, 'base_sen' => $c->base_sen,
            'rate' => Money::bpToPercent($c->rate_bp), 'amount_sen' => $c->amount_sen, 'status' => $c->status,
            'payout_id' => $c->payout_id, 'earned_at' => $c->earned_at?->toIso8601String()];
    }

    public static function animal(Animal $a): array
    {
        return ['id' => $a->id, 'tag' => $a->tag, 'type' => $a->type, 'programme_id' => $a->programme_id, 'shares_filled' => $a->shares_filled,
            'status' => $a->status, 'implementer_id' => (string) $a->implementer_id, 'local_cost' => $a->local_cost,
            'created_at' => $a->created_at->toIso8601String(), 'slaughter_day' => $a->slaughter_day?->toDateString()];
    }

    /** Names on the animal (paid bookings), by share number. @return list<array{name: string, booking_ref: string, share_no: int|null, position: int}> */
    public static function namesOn(Animal $a): array
    {
        return BookingParticipant::query()->where('animal_id', $a->id)
            ->whereHas('booking', fn ($q) => $q->where('status', 'dibayar'))->orderBy('share_no')->get()
            ->map(fn (BookingParticipant $p) => ['name' => $p->name, 'booking_ref' => $p->booking_ref, 'share_no' => $p->share_no, 'position' => $p->position])->all();
    }

    public static function animalRow(Animal $a): array
    {
        $a->loadMissing(['programme', 'implementer']);

        return [...self::animal($a), 'programme_title' => $a->programme->title, 'country' => $a->programme->country,
            'implementer_name' => $a->implementer_id === null ? '' : $a->implementer->name,
            'media_count' => MediaItem::query()->where('animal_id', $a->id)->where('state', 'dimuat_naik')->count(),
            'names' => array_column(self::namesOn($a), 'name')];
    }

    public static function implementer(Implementer $i): array
    {
        $i->loadMissing('programmes');

        return ['id' => $i->id, 'name' => $i->name, 'country' => $i->country, 'contact_name' => $i->contact_name,
            'contact_email' => $i->contact_email, 'contact_phone' => $i->contact_phone, 'login_email' => $i->contact_email,
            'programme_ids' => $i->programmes->pluck('id')->all(), 'last_active_at' => $i->last_active_at?->toIso8601String()];
    }

    public static function report(DistributionReport $r): array
    {
        $r->loadMissing('programme');
        $name = Implementer::query()->where('id', $r->submitted_by)->value('contact_name');

        return [...FieldPresenter::report($r), 'programme_title' => $r->programme->title, 'country' => $r->programme->country,
            'submitted_by_name' => is_string($name) ? $name : $r->submitted_by];
    }

    public static function payout(CommissionPayout $p): array
    {
        /** @var Agent $a */
        $a = $p->agent;

        return [...AgentStats::payout($p, $a->code), 'org_name' => $a->org_name,
            'bank_account_masked' => '·····'.$a->bank_account_last4, 'bank_name' => $a->bank_name];
    }
}
