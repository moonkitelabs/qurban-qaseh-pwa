<?php

namespace App\Console\Commands;

use App\Support\Contract\ContractRoutes;
use Illuminate\Console\Command;

class ContractStatus extends Command
{
    protected $signature = 'contract:status {--strict : Fail when any documented endpoint is missing}';

    protected $description = 'Compare routes/api.php with docs/api-contract.md';

    public function handle(): int
    {
        $documented = ContractRoutes::documented();
        $missing = ContractRoutes::missing();
        $extra = ContractRoutes::undocumented();

        $this->info(sprintf('%d of %d documented endpoints implemented.', count($documented) - count($missing), count($documented)));
        foreach ($missing as $m) {
            $this->line("  missing: {$m}");
        }
        foreach ($extra as $e) {
            $this->error("  not in contract: {$e}");
        }

        return $extra !== [] || ($this->option('strict') && $missing !== []) ? self::FAILURE : self::SUCCESS;
    }
}
