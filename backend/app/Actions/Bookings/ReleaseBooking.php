<?php

namespace App\Actions\Bookings;

use App\Models\Booking;
use App\Models\Package;
use App\Models\Payment;
use App\Models\StatusEvent;
use Illuminate\Support\Facades\DB;

/**
 * An unpaid booking ends (tamat_tempoh, gagal or dibatalkan): release its held quota and close its
 * open payment. Safe to call twice: only a booking still `menunggu_bayaran` changes.
 */
class ReleaseBooking
{
    public function handle(string $ref, string $status, string $actor = 'Sistem', ?string $note = null): bool
    {
        return DB::transaction(function () use ($ref, $status, $actor, $note) {
            /** @var Booking|null $b */
            $b = Booking::query()->lockForUpdate()->find($ref);
            if (! $b || $b->status !== 'menunggu_bayaran') {
                return false;
            }
            $pk = Package::query()->where('programme_id', $b->programme_id)->where('type', $b->package_type)->lockForUpdate()->first();
            if ($pk) {
                $pk->held = max(0, $pk->held - $b->quantity);
                $pk->save();
            }
            $b->update(['status' => $status]);
            Payment::query()->where('booking_ref', $ref)->where('status', 'dicipta')
                ->update(['status' => $status === 'gagal' ? 'gagal' : 'tamat']);
            StatusEvent::query()->create(['subject_type' => 'booking', 'subject_id' => $ref, 'status' => $status, 'note' => $note, 'actor' => $actor, 'at' => $status === 'tamat_tempoh' ? $b->expires_at : now()]);

            return true;
        });
    }
}
