<?php

namespace App\Actions\Payments;

use App\Actions\Bookings\ReleaseBooking;
use App\Models\Agent;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\CustomerSavedName;
use App\Models\Package;
use App\Models\Payment;
use App\Models\StatusEvent;
use App\Payments\GatewayEvent;
use App\Services\Allocator;
use App\Services\AuditLogger;
use App\Services\BookingMailer;
use App\Services\CommissionRates;
use App\Support\Money;
use Illuminate\Support\Facades\DB;

/**
 * Apply a verified gateway outcome to a booking (webhook or reconciliation). Idempotent: a booking
 * already `dibayar` is left alone. On success: sold, allocation, commission, events, saved names, emails.
 */
class ApplyGatewayEvent
{
    public function __construct(
        private Allocator $allocator,
        private ReleaseBooking $release,
        private CommissionRates $rates,
        private BookingMailer $mailer,
        private AuditLogger $audit,
    ) {}

    /** @return string what happened: paid | failed | ignored | late_no_quota | amount_mismatch */
    public function handle(GatewayEvent $e): string
    {
        $result = DB::transaction(function () use ($e) {
            /** @var Booking|null $b */
            $b = Booking::query()->lockForUpdate()->find($e->bookingRef);
            if (! $b || $b->status === 'dibayar' || $e->outcome === 'dicipta') {
                return 'ignored';
            }
            /** @var Payment|null $pay */
            $pay = Payment::query()->where('booking_ref', $b->ref)->latest('created_at')->lockForUpdate()->first();
            $bank = $e->method === 'FPX' ? $e->bank : null;

            if ($e->outcome === 'gagal') {
                $b->update(['payment_method' => $e->method, 'fpx_bank' => $bank]);
                $pay?->update(['method' => $e->method, 'bank' => $bank, 'raw_payload' => $e->raw]);
                $this->release->handle($b->ref, 'gagal', 'Gerbang bayaran');

                return 'failed';
            }

            if ($e->amountSen !== $b->amount_sen) {
                $this->audit->record("Bayaran tidak sepadan {$b->ref}", 'Jumlah gerbang '.Money::rm($e->amountSen).' berbanding '.Money::rm($b->amount_sen).'. Perlu disemak.', $b);

                return 'amount_mismatch';
            }

            /** @var Package $pk */
            $pk = Package::query()->where('programme_id', $b->programme_id)->where('type', $b->package_type)->lockForUpdate()->firstOrFail();
            if ($b->status === 'menunggu_bayaran') {
                $pk->held = max(0, $pk->held - $b->quantity);
            } elseif ($pk->quota - $pk->sold - $pk->held < $b->quantity) {
                // Paid after expiry or failure, and the quota is gone: keep the money on record for a refund.
                $pay?->update(['status' => 'berjaya', 'method' => $e->method, 'bank' => $bank, 'gateway_ref' => $e->gatewayRef ?? $pay->gateway_ref, 'paid_at' => now(), 'raw_payload' => $e->raw]);
                $this->audit->record("Bayaran lewat {$b->ref}", 'Bayaran diterima selepas tempahan tamat dan kuota telah penuh. Pulangkan wang kepada pelanggan.', $b);

                return 'late_no_quota';
            }
            $pk->sold += $b->quantity;
            $pk->save();

            $now = now();
            $b->update(['status' => 'dibayar', 'paid_at' => $now, 'payment_method' => $e->method, 'fpx_bank' => $bank]);
            $pay?->update(['status' => 'berjaya', 'method' => $e->method, 'bank' => $bank, 'gateway_ref' => $e->gatewayRef ?? $pay->gateway_ref, 'paid_at' => $now, 'raw_payload' => $e->raw]);

            $tags = $this->allocator->allocate($b);
            StatusEvent::query()->create(['subject_type' => 'booking', 'subject_id' => $b->ref, 'status' => 'dibayar', 'actor' => 'Gerbang bayaran', 'at' => $now]);
            StatusEvent::query()->create(['subject_type' => 'booking', 'subject_id' => $b->ref, 'status' => 'diagih', 'actor' => 'Sistem', 'note' => implode(', ', $tags), 'at' => $now]);

            if ($b->agent_id) {
                $agent = Agent::query()->find($b->agent_id);
                $bp = $this->rates->rateBp($agent);
                Commission::query()->create([
                    'booking_ref' => $b->ref, 'agent_id' => $b->agent_id, 'base_sen' => $b->amount_sen, 'rate_bp' => $bp,
                    'amount_sen' => (int) round($b->amount_sen * $bp / 10000), 'status' => 'terkumpul', 'earned_at' => $now,
                ]);
            }

            foreach ($b->participants()->pluck('name') as $name) {
                CustomerSavedName::query()->firstOrCreate(['customer_id' => $b->customer_id, 'name' => $name]);
            }
            $b->customer()->update(['last_booking_at' => $now]);

            return 'paid';
        });

        if ($result === 'paid') {
            $b = Booking::query()->findOrFail($e->bookingRef);
            $this->mailer->receipt($b);
            $this->mailer->allocated($b);
        }

        return $result;
    }
}
