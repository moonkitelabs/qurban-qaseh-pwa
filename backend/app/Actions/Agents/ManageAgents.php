<?php

namespace App\Actions\Agents;

use App\Exceptions\ApiException;
use App\Models\Agent;
use App\Models\AgentDocument;
use App\Models\AgentPage;
use App\Models\User;
use App\Services\AgentStats;
use App\Services\AuditLogger;
use App\Services\CommissionRates;
use App\Services\SettingsStore;
use App\Services\StaffMailer;
use App\Services\Uploads;
use App\Support\Actor;
use App\Support\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** Admin: applications, suspension and rates (§3.9). */
class ManageAgents
{
    public function __construct(
        private AuditLogger $audit,
        private StaffMailer $mailer,
        private AgentStats $stats,
        private CommissionRates $rates,
        private SettingsStore $settings,
        private Uploads $uploads,
    ) {}

    public function approve(string $id, string $code, mixed $specialRate): Agent
    {
        $code = strtoupper(trim($code));
        if (! preg_match('/^[A-Z0-9]{4,8}$/', $code)) {
            throw ApiException::validation(['code' => 'Format kod tidak sah'], 'Kod ejen mesti 4–8 huruf/nombor.');
        }
        $bp = $this->rateBp($specialRate);
        [$agent, $newUser] = DB::transaction(function () use ($id, $code, $bp) {
            $a = Agent::query()->lockForUpdate()->find($id);
            if (! $a || $a->status !== 'menunggu') {
                throw ApiException::notFound('Permohonan tidak dijumpai.');
            }
            if (Agent::query()->where('code', $code)->where('id', '!=', $id)->exists()) {
                throw ApiException::validation(['code' => 'Kod telah digunakan'], 'Kod telah digunakan.');
            }
            $a->update(['code' => $code, 'status' => 'aktif', 'special_rate_bp' => $bp, 'approved_at' => now(), 'approved_by' => Actor::name()]);
            AgentDocument::query()->where('agent_id', $a->id)->update(['status' => 'disemak']);
            $page = AgentPage::query()->where('agent_id', $a->id)->first();
            if ($page?->draft) {
                $page->update(['published' => $this->uploads->publishApplicationFiles($page->draft, $a->id), 'draft' => null, 'status' => 'diterbitkan', 'published_at' => now(), 'reviewed_by' => Actor::name()]);
            }
            $this->stats->ensureLinks($a);
            $user = null;
            if (! User::query()->where('email', $a->contact_email)->exists()) {
                $user = User::query()->create([
                    'name' => $a->contact_name, 'email' => $a->contact_email, 'role' => 'agen', 'agent_id' => $a->id,
                    'password' => Hash::make(Str::random(40)), 'is_active' => true,
                ]);
            }
            $rate = $bp ? 'kadar khas '.Money::bpToPercent($bp).'%' : 'kadar lalai '.$this->settings->get('commission', 'default_rate').'%';
            $this->audit->record("Luluskan ejen {$code}", "{$a->org_name} · {$rate} · e-mel kelulusan dihantar", $a);

            return [$a, $user];
        });
        $this->mailer->agentApproved($agent, $newUser);

        return $agent;
    }

    public function reject(string $id, string $reason): Agent
    {
        $reason = trim($reason);
        if ($reason === '') {
            throw ApiException::validation(['reason' => 'Wajib'], 'Nyatakan sebab penolakan.');
        }
        $a = DB::transaction(function () use ($id, $reason) {
            $a = Agent::query()->lockForUpdate()->find($id);
            if (! $a || $a->status !== 'menunggu') {
                throw ApiException::notFound('Permohonan tidak dijumpai.');
            }
            $a->update(['status' => 'ditolak', 'rejection_reason' => $reason, 'rejected_at' => now()]);
            AgentPage::query()->where('agent_id', $a->id)->update(['status' => 'ditolak', 'review_note' => $reason]);
            $this->audit->record("Tolak permohonan ejen {$a->code}", "{$a->org_name} · {$reason}", $a);

            return $a;
        });
        $this->mailer->agentRejected($a);

        return $a;
    }

    public function suspend(string $code, string $reason): Agent
    {
        $a = $this->find($code);
        if ($a->status !== 'aktif') {
            throw ApiException::conflict('Hanya ejen aktif boleh digantung.');
        }
        $a->update(['status' => 'digantung', 'suspended_reason' => trim($reason) ?: null]);
        $this->audit->record("Gantung ejen {$a->code}", trim($reason) ?: 'Digantung serta-merta', $a);
        $this->mailer->agentSuspended($a, trim($reason));

        return $a;
    }

    public function reactivate(string $code): Agent
    {
        $a = $this->find($code);
        if ($a->status !== 'digantung') {
            throw ApiException::conflict('Hanya ejen yang digantung boleh diaktifkan semula.');
        }
        $a->update(['status' => 'aktif', 'suspended_reason' => null]);
        $this->stats->ensureLinks($a);
        $this->audit->record("Aktifkan semula ejen {$a->code}", $a->org_name, $a);

        return $a;
    }

    /** Future commissions only: existing commissions keep their rate. */
    public function setRate(string $code, mixed $specialRate): Agent
    {
        $a = $this->find($code);
        $before = $this->rates->ratePercent($a);
        $a->update(['special_rate_bp' => $this->rateBp($specialRate)]);
        $this->audit->record("Tukar kadar komisen {$a->code} {$before}% → {$this->rates->ratePercent($a)}%", 'Terpakai untuk komisen akan datang sahaja', $a);

        return $a;
    }

    public function find(string $code): Agent
    {
        $a = Agent::query()->where('code', strtoupper($code))->first();
        if (! $a) {
            throw ApiException::notFound('Ejen tidak dijumpai.');
        }

        return $a;
    }

    private function rateBp(mixed $rate): ?int
    {
        if ($rate === null || $rate === '') {
            return null;
        }
        if (! is_numeric($rate) || (float) $rate < 0 || (float) $rate > 30) {
            throw ApiException::validation(['special_rate' => 'Kadar antara 0% dan 30%']);
        }

        return Money::percentToBp((float) $rate);
    }
}
