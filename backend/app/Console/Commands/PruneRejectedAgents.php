<?php

namespace App\Console\Commands;

use App\Models\Agent;
use App\Models\AgentDocument;
use App\Models\AgentPage;
use App\Services\AuditLogger;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Daily: PDPA retention for rejected ejen applications. 90 days after rejection, delete the application's
 * documents (MyKad copies, selfie, bank statement, registration papers), the encrypted MyKad number and
 * bank account, and the unpublished page (its photos are then removed by `uploads:prune-applications`).
 * The masked MyKad, name and rejection reason stay, so staff can still answer questions about it.
 */
class PruneRejectedAgents extends Command
{
    public const DAYS = 90;

    protected $signature = 'agents:prune-rejected';

    protected $description = 'Delete the documents and MyKad of ejen applications rejected more than 90 days ago';

    public function handle(AuditLogger $audit): int
    {
        $n = 0;
        Agent::query()->where('status', 'ditolak')->whereNull('documents_purged_at')
            ->where(fn ($q) => $q->where('rejected_at', '<', now()->subDays(self::DAYS))
                ->orWhere(fn ($q) => $q->whereNull('rejected_at')->where('updated_at', '<', now()->subDays(self::DAYS))))
            ->each(function (Agent $a) use ($audit, &$n) {
                $paths = AgentDocument::query()->where('agent_id', $a->id)->whereNotNull('path')->pluck('path')->all();
                DB::transaction(function () use ($a) {
                    AgentDocument::query()->where('agent_id', $a->id)->delete();
                    AgentPage::query()->where('agent_id', $a->id)->delete();
                    $a->forceFill(['id_number' => null, 'id_number_hash' => null, 'bank_account' => '', 'documents_purged_at' => now()])->save();
                });
                Storage::delete($paths);
                Storage::deleteDirectory("private/agent-documents/{$a->id}");
                $audit->record("Padam dokumen permohonan ejen {$a->code}", 'Tempoh simpanan '.self::DAYS.' hari selepas penolakan', $a);
                $n++;
            });
        $this->info("{$n} applications cleared");

        return self::SUCCESS;
    }
}
