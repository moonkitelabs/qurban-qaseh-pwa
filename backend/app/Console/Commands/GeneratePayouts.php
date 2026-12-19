<?php

namespace App\Console\Commands;

use App\Actions\Payouts\Payouts;
use Illuminate\Console\Command;

/** 1st of the month, 01:00 MYT: draft last month's commission payouts (same as POST /penganjur/payouts/generate). */
class GeneratePayouts extends Command
{
    protected $signature = 'payouts:generate';

    protected $description = "Draft last month's commission payouts";

    public function handle(Payouts $payouts): int
    {
        $r = $payouts->generate();
        $this->info("{$r['created']} payouts drafted; ".count($r['rolled_over']).' rolled over');

        return self::SUCCESS;
    }
}
