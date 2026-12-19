<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/** Daily: delete OTP codes and lockouts that can no longer matter. */
class PurgeOtps extends Command
{
    protected $signature = 'otp:purge';

    protected $description = 'Delete expired OTP codes and lockouts';

    public function handle(): int
    {
        $codes = DB::table('otp_codes')->where('expires_at', '<', now()->subDay())->delete();
        $locks = DB::table('otp_lockouts')->where(fn ($q) => $q->whereNull('locked_until')->orWhere('locked_until', '<', now()))
            ->where('window_started_at', '<', now()->subDay())->delete();
        $this->info("{$codes} codes, {$locks} lockouts deleted");

        return self::SUCCESS;
    }
}
