<?php

namespace App\Http\Controllers\Api;

use App\Actions\Agents\AgentPages;
use App\Actions\Agents\ApplyAsAgent;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\AgentBankChangeRequest;
use App\Models\CommissionPayout;
use App\Models\Programme;
use App\Presenters\AgentPresenter;
use App\Services\AgentStats;
use App\Services\AuditLogger;
use App\Services\CommissionRates;
use App\Support\Actor;
use App\Support\ApiResponse;
use App\Support\Csv;
use App\Support\ListQuery;
use App\Support\Text;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The application form (public) and the ejen portal (role agen; §3.6, §3.7). */
class AgentController extends Controller
{
    public function __construct(private AgentStats $stats) {}

    /** POST /agent-applications */
    public function apply(Request $request, ApplyAsAgent $apply): JsonResponse
    {
        if (filled($request->input('website'))) {
            throw ApiException::validation([], 'Sila semak maklumat permohonan.');
        }

        return ApiResponse::created($apply->handle($request->all()));
    }

    /** GET /agen/summary */
    public function summary(CommissionRates $rates): JsonResponse
    {
        $a = Actor::agent();
        $perf = $this->stats->performance($a);
        $t = $this->stats->commissionTotals($a->id);
        $byProgramme = Programme::query()->whereIn('id', $this->stats->seasonProgrammeIds())->orderBy('created_at')->get()
            ->map(function (Programme $p) use ($a) {
                $q = $p->bookings()->where('agent_id', $a->id)->where('status', 'dibayar');

                return ['programme' => $p->title, 'sales_sen' => (int) (clone $q)->sum('amount_sen'), 'bookings' => (clone $q)->count()];
            })->filter(fn ($x) => $x['bookings'] > 0)->values()->all();

        return ApiResponse::ok([
            'agent' => AgentPresenter::agent($a), 'rate' => $rates->ratePercent($a), 'sales_sen' => $perf['sales_sen'], 'paid_bookings' => $perf['paid_bookings'],
            'commission_earned_sen' => $t['earned_sen'], 'commission_paid_sen' => $t['paid_sen'], 'unpaid_sen' => $t['outstanding_sen'],
            'next_payout_date' => AgentStats::nextPayoutDate(),
            'funnel' => ['clicks' => $perf['clicks'], 'bookings_started' => $perf['bookings_started'], 'paid_bookings' => $perf['paid_bookings']],
            'by_programme' => $byProgramme,
        ]);
    }

    /** GET /agen/links */
    public function links(): JsonResponse
    {
        $a = Actor::agent();
        if ($a->status === 'aktif') {
            $this->stats->ensureLinks($a);
        }

        return ApiResponse::ok($this->stats->linkViews($a));
    }

    /** GET /agen/transactions (CSV with ?format=csv). No personal data. */
    public function transactions(Request $request): JsonResponse|Response
    {
        $q = ListQuery::from($request);
        $rows = $this->stats->transactions(Actor::agent(), ['status' => $q->filter('status'), 'programme_id' => $q->filter('programme_id')]);
        if ($q->search) {
            $s = mb_strtolower($q->search);
            $rows = array_values(array_filter($rows, fn ($r) => str_contains(mb_strtolower($r['ref'].' '.$r['programme_title']), $s)));
        }
        if ($q->csv) {
            return Csv::stream('transaksi-rujukan.csv', ['Tarikh', 'Rujukan', 'Program', 'Pakej', 'Kuantiti', 'Jumlah (RM)', 'Status', 'Komisen (RM)', 'Status komisen'],
                array_map(fn ($r) => [$r['date'], $r['ref'], $r['programme_title'], Text::PACKAGE_LABEL[$r['package_type']] ?? $r['package_type'], $r['quantity'],
                    number_format($r['amount_sen'] / 100, 2, '.', ''), $r['status'], $r['commission_sen'] === null ? '' : number_format($r['commission_sen'] / 100, 2, '.', ''), $r['commission_status'] ?? ''], $rows));
        }

        return ApiResponse::paginatedArray($rows, $q);
    }

    /** GET /agen/payouts */
    public function payouts(): JsonResponse
    {
        $a = Actor::agent();

        return ApiResponse::ok(CommissionPayout::query()->where('agent_id', $a->id)->orderByDesc('period_start')->get()
            ->map(fn (CommissionPayout $p) => AgentStats::payout($p, $a->code))->all());
    }

    /** GET /agen/profile */
    public function profile(): JsonResponse
    {
        return ApiResponse::ok(AgentPresenter::agent(Actor::agent()));
    }

    /** PATCH /agen/profile { contact?, bank_change_request? }: a bank change waits for admin approval. */
    public function updateProfile(Request $request, AuditLogger $audit): JsonResponse
    {
        $a = Actor::agent();
        $data = $request->validate([
            'contact' => ['sometimes', 'array'],
            'contact.name' => ['required_with:contact', 'string', 'max:160'],
            'contact.position' => ['nullable', 'string', 'max:120'],
            'contact.phone' => ['required_with:contact', 'string', 'max:30'],
            'contact.email' => ['required_with:contact', 'email', 'max:255'],
            'bank_change_request' => ['sometimes', 'array'],
            'bank_change_request.bank_name' => ['required_with:bank_change_request', 'string', 'max:80'],
            'bank_change_request.bank_account' => ['required_with:bank_change_request', 'string', 'max:30'],
        ]);
        if (isset($data['contact'])) {
            if (! Text::phoneValid($data['contact']['phone'])) {
                throw ApiException::validation(['contact.phone' => 'No. telefon tidak sah']);
            }
            if ($a->org_type !== 'individu' && trim((string) ($data['contact']['position'] ?? '')) === '') {
                throw ApiException::validation(['contact.position' => 'Wajib diisi']);
            }
            $a->update([
                // An individual is their own contact: the name stays the verified MyKad name.
                'contact_name' => $a->org_type === 'individu' ? $a->org_name : Text::squish($data['contact']['name']),
                'contact_position' => $a->org_type === 'individu' ? '' : trim((string) $data['contact']['position']),
                'contact_phone' => Text::intlPhone($data['contact']['phone']), 'contact_email' => mb_strtolower(trim($data['contact']['email'])),
            ]);
            $audit->record("Kemas kini hubungan ejen {$a->code}", $a->contact_name, $a);
        }
        if (isset($data['bank_change_request'])) {
            $acct = (string) preg_replace('/\D/', '', $data['bank_change_request']['bank_account']);
            if (strlen($acct) < 8 || strlen($acct) > 20) {
                throw ApiException::validation(['bank_change_request.bank_account' => 'No. akaun tidak sah']);
            }
            AgentBankChangeRequest::query()->create([
                'agent_id' => $a->id, 'bank_name' => $data['bank_change_request']['bank_name'], 'bank_account' => $acct,
                'bank_account_holder' => $a->bank_account_holder, 'status' => 'menunggu',
            ]);
            $audit->record("Permintaan tukar akaun bank {$a->code}", "{$data['bank_change_request']['bank_name']} ·····".substr($acct, -4).' · menunggu kelulusan admin', $a);
        }

        return ApiResponse::ok(AgentPresenter::agent($a->fresh() ?? $a));
    }

    // ---------- halaman ejen ----------

    public function myPage(AgentPages $pages): JsonResponse
    {
        return ApiResponse::ok($pages->mine(Actor::agent()));
    }

    public function savePageDraft(Request $request, AgentPages $pages): JsonResponse
    {
        return ApiResponse::ok($pages->saveDraft(Actor::agent(), $request->all()));
    }

    public function submitPage(AgentPages $pages): JsonResponse
    {
        return ApiResponse::ok($pages->submit(Actor::agent()));
    }

    public function withdrawPage(AgentPages $pages): JsonResponse
    {
        return ApiResponse::ok($pages->withdraw(Actor::agent()));
    }

    public function discardPageDraft(AgentPages $pages): JsonResponse
    {
        return ApiResponse::ok($pages->discard(Actor::agent()));
    }
}
