<?php

namespace App\Actions\Agents;

use App\Exceptions\ApiException;
use App\Models\Agent;
use App\Models\AgentPage;
use App\Models\Programme;
use App\Presenters\AgentPresenter;
use App\Presenters\ProgrammePresenter;
use App\Services\AuditLogger;
use App\Services\StaffMailer;
use App\Support\Actor;
use App\Support\AgentPageRules;
use Illuminate\Support\Facades\DB;

/** Halaman ejen: public page, the ejen's draft workflow and the admin review (§3.3, §3.7, §3.9). */
class AgentPages
{
    public function __construct(private AuditLogger $audit, private StaffMailer $mailer) {}

    /** GET /agents/{code}/page: never bank, registration or contact-person data. */
    public function publicPage(string $code, ?string $slug): array
    {
        $c = strtoupper(trim($code));
        $a = Agent::query()->with('page')->where('code', $c)->first();
        if (! $a || $a->status !== 'aktif' || $a->page?->status === 'diturunkan') {
            return ['active' => false, 'code' => $c];
        }
        $published = $a->page?->published;
        $content = AgentPageRules::publicContent($published ?? AgentPageRules::starter($a));
        $open = Programme::query()->with('packages')->where('status', 'dibuka')->orderBy('created_at')->get();

        $chosen = [];
        foreach ($content['programmes'] as $x) {
            $p = $open->firstWhere('id', $x['programme_id']);
            if ($p) {
                $chosen[] = ['programme' => $p, 'note' => $x['note']];
            }
        }
        $list = $chosen ?: $open->map(fn (Programme $p) => ['programme' => $p, 'note' => ''])->all();
        $s = $slug !== null && trim($slug) !== '' ? trim($slug) : null;
        $featured = $s ? $open->firstWhere('slug', $s) : null;
        if ($featured) {
            $list = array_values(array_filter($list, fn ($x) => $x['programme']->id !== $featured->id));
            $inList = array_values(array_filter($chosen ?: [], fn ($x) => $x['programme']->id === $featured->id));
            array_unshift($list, ['programme' => $featured, 'note' => $inList[0]['note'] ?? '']);
        }

        return [
            'active' => true, 'code' => $c, 'org_name' => $a->org_name, 'org_type' => $a->org_type, 'state' => $a->state,
            'starter' => $published === null, 'content' => $content,
            'programmes' => array_map(fn ($x) => ['programme' => ProgrammePresenter::card($x['programme']), 'note' => $x['note']], $list),
            'featured_slug' => $featured?->slug, 'featured_closed' => $s !== null && ! $featured,
        ];
    }

    // ---------- ejen ----------

    public function mine(Agent $a): array
    {
        $a->load('page');

        return [
            'code' => $a->code, 'org_name' => $a->org_name, 'org_type' => $a->org_type, 'state' => $a->state,
            'page' => $a->page ? AgentPresenter::page($a->page, $a->code) : null, 'starter' => AgentPageRules::starter($a),
        ];
    }

    public function saveDraft(Agent $a, array $content): array
    {
        $this->check($content);
        DB::transaction(function () use ($a, $content) {
            $p = $this->editable($a);
            $p->update(['draft' => AgentPageRules::normalise($content), 'status' => 'draf']);
        });

        return $this->mine($a);
    }

    public function submit(Agent $a): array
    {
        DB::transaction(function () use ($a) {
            $p = $this->editable($a);
            if (! $p->draft) {
                throw ApiException::validation([], 'Tiada perubahan untuk dihantar.');
            }
            $this->check($p->draft);
            $p->update(['status' => 'menunggu_semakan', 'submitted_at' => now(), 'review_note' => null]);
            $this->audit->record("Hantar halaman ejen {$a->code} untuk semakan", implode(', ', AgentPageRules::changedKeys($p->draft, $p->published)), $a);
        });

        return $this->mine($a);
    }

    public function withdraw(Agent $a): array
    {
        $p = $this->editable($a);
        if ($p->status !== 'menunggu_semakan') {
            throw ApiException::validation([], 'Halaman tidak sedang disemak.');
        }
        $p->update(['status' => 'draf']);

        return $this->mine($a);
    }

    public function discard(Agent $a): array
    {
        $p = $this->editable($a);
        $p->update(['draft' => null, 'status' => $p->published ? 'diterbitkan' : 'draf', 'review_note' => null]);

        return $this->mine($a);
    }

    // ---------- admin ----------

    public function review(AgentPage $p): array
    {
        $a = $p->agent;
        $content = $p->draft ?? $p->published;

        return [
            'page' => AgentPresenter::page($p, $a->code), 'org_name' => $a->org_name, 'org_type' => $a->org_type, 'state' => $a->state,
            'agent_status' => $a->status, 'flags' => $content ? AgentPageRules::flags($content) : [],
            'changed' => AgentPageRules::changedKeys($p->draft, $p->published),
        ];
    }

    /** @return list<array<string, mixed>> */
    public function queue(?string $status): array
    {
        return AgentPage::query()->with('agent')->when($status, fn ($q) => $q->where('status', $status))
            ->orderByDesc('submitted_at')->get()->map(fn (AgentPage $p) => $this->review($p))->all();
    }

    public function act(string $code, string $action, string $note): array
    {
        $note = trim($note);
        if (in_array($action, ['tolak', 'turunkan'], true) && $note === '') {
            throw ApiException::validation(['note' => 'Wajib'], 'Nyatakan sebab.');
        }
        $result = DB::transaction(function () use ($code, $action, $note) {
            $a = Agent::query()->where('code', strtoupper($code))->first();
            $p = $a ? AgentPage::query()->where('agent_id', $a->id)->lockForUpdate()->first() : null;
            if (! $a || ! $p) {
                throw ApiException::notFound('Halaman tidak dijumpai.');
            }
            $notPending = fn () => ApiException::validation([], 'Tiada perubahan menunggu semakan.');
            if ($action === 'lulus') {
                if ($p->status !== 'menunggu_semakan' || ! $p->draft) {
                    throw $notPending();
                }
                if ($a->status === 'menunggu') {
                    throw ApiException::validation([], 'Halaman ini diluluskan bersama permohonan ejen (Kelulusan ejen).');
                }
                $p->fill(['published' => $p->draft, 'draft' => null, 'status' => 'diterbitkan', 'published_at' => now(), 'review_note' => null]);
                $this->audit->record("Terbitkan halaman ejen {$a->code}", $a->org_name, $a);
            } elseif ($action === 'tolak') {
                if ($p->status !== 'menunggu_semakan') {
                    throw $notPending();
                }
                $p->fill(['status' => 'ditolak', 'review_note' => $note]);
                $this->audit->record("Tolak perubahan halaman ejen {$a->code}", $note, $a);
            } elseif ($action === 'turunkan') {
                if ($p->status === 'diturunkan') {
                    throw ApiException::validation([], 'Halaman telah diturunkan.');
                }
                $p->fill(['status' => 'diturunkan', 'review_note' => $note]);
                $this->audit->record("Turunkan halaman ejen {$a->code}", $note, $a);
            } else {
                if ($p->status !== 'diturunkan') {
                    throw ApiException::validation([], 'Halaman tidak diturunkan.');
                }
                $p->fill(['status' => $p->draft ? 'draf' : ($p->published ? 'diterbitkan' : 'draf'), 'review_note' => null]);
                $this->audit->record("Pulihkan halaman ejen {$a->code}", $a->org_name, $a);
            }
            $p->reviewed_by = Actor::name();
            $p->save();

            return [$a, $p];
        });
        [$a, $p] = $result;
        if ($action !== 'pulihkan') {
            $this->mailer->pageReviewed($a, $action, $note);
        }

        return $this->review($p);
    }

    private function check(array $content): void
    {
        $f = AgentPageRules::validate($content);
        if ($f) {
            throw ApiException::validation($f, 'Sila semak maklumat halaman.');
        }
    }

    private function editable(Agent $a): AgentPage
    {
        /** @var AgentPage|null $p */
        $p = AgentPage::query()->where('agent_id', $a->id)->lockForUpdate()->first();
        if ($p?->status === 'diturunkan') {
            throw ApiException::forbidden('Halaman anda telah diturunkan. Hubungi Platform Admin.');
        }

        return $p ?? AgentPage::query()->create(['agent_id' => $a->id, 'status' => 'draf']);
    }
}
