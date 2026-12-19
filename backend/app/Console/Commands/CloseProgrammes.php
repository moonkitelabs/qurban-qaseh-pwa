<?php

namespace App\Console\Commands;

use App\Models\Programme;
use App\Services\AuditLogger;
use Illuminate\Console\Command;

/** Hourly: open programmes past `closes_at` become `ditutup`. */
class CloseProgrammes extends Command
{
    protected $signature = 'programmes:close';

    protected $description = 'Close programmes past their closing date';

    public function handle(AuditLogger $audit): int
    {
        Programme::query()->where('status', 'dibuka')->where('closes_at', '<', now())->get()
            ->each(function (Programme $p) use ($audit) {
                $p->update(['status' => 'ditutup']);
                $audit->record("Tutup program {$p->title}", 'Tarikh tutup tempahan telah tiba');
            });

        return self::SUCCESS;
    }
}
