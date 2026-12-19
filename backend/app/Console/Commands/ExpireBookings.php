<?php

namespace App\Console\Commands;

use App\Actions\Bookings\ReleaseBooking;
use App\Models\Booking;
use Illuminate\Console\Command;

/** Every 5 minutes: unpaid bookings past their payment window expire and release their quota. */
class ExpireBookings extends Command
{
    protected $signature = 'bookings:expire';

    protected $description = 'Expire unpaid bookings and release held quota';

    public function handle(ReleaseBooking $release): int
    {
        $n = 0;
        Booking::query()->where('status', 'menunggu_bayaran')->where('expires_at', '<', now())
            ->pluck('ref')->each(function (string $ref) use ($release, &$n) {
                $n += (int) $release->handle($ref, 'tamat_tempoh');
            });
        $this->info("Expired {$n} booking(s).");

        return self::SUCCESS;
    }
}
