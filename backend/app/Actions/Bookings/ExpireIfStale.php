<?php

namespace App\Actions\Bookings;

use App\Models\Booking;

/** Expire one booking on read when its window has passed (the scheduled job does the rest). */
class ExpireIfStale
{
    public function __construct(private ReleaseBooking $release) {}

    public function handle(Booking $b): Booking
    {
        if ($b->status === 'menunggu_bayaran' && $b->expires_at->isPast()) {
            $this->release->handle($b->ref, 'tamat_tempoh');

            return $b->fresh() ?? $b;
        }

        return $b;
    }
}
