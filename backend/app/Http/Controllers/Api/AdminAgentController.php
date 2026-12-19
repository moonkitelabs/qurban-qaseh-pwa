<?php

namespace App\Http\Controllers\Api;

use App\Actions\Agents\AgentPages;
use App\Actions\Agents\ManageAgents;
use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\CommissionPayout;
use App\Presenters\AgentPresenter;
use App\Services\AgentStats;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Platform Admin: applications, agents, ejen pages (§3.9); agent performance for the Penganjur (§3.8). */
class AdminAgentController extends Controller
{
    public function __construct(private ManageAgents $manage, private AgentStats $stats) {}

    /** GET /admin/agent-applications */
    public function applications(): JsonResponse
    {
        return ApiResponse::ok(Agent::query()->where('status', 'menunggu')->orderByDesc('applied_at')->get()
            ->map(fn (Agent $a) => AgentPresenter::agent($a))->all());
    }

    public function approve(Request $request, string $id): JsonResponse
    {
        $data = $request->validate(['code' => ['required', 'string', 'max:12'], 'special_rate' => ['present', 'nullable']]);

        return ApiResponse::ok(AgentPresenter::agent($this->manage->approve($id, $data['code'], $data['special_rate'])));
    }

    public function reject(Request $request, string $id): JsonResponse
    {
        return ApiResponse::ok(AgentPresenter::agent($this->manage->reject($id, (string) $request->input('reason', ''))));
    }

    /** GET /admin/agents */
    public function index(): JsonResponse
    {
        return ApiResponse::ok(Agent::query()->where('status', '!=', 'menunggu')->orderBy('code')->get()
            ->map(fn (Agent $a) => $this->stats->performance($a))->all());
    }

    /** GET /penganjur/agents/performance: active and suspended agents. */
    public function performance(): JsonResponse
    {
        return ApiResponse::ok(Agent::query()->whereIn('status', ['aktif', 'digantung'])->orderBy('code')->get()
            ->map(fn (Agent $a) => $this->stats->performance($a))->all());
    }

    /** GET /admin/agents/{code} */
    public function show(string $code): JsonResponse
    {
        $a = $this->manage->find($code);

        return ApiResponse::ok([
            'agent' => AgentPresenter::agent($a), 'performance' => $this->stats->performance($a), 'links' => $this->stats->linkViews($a),
            'transactions' => $this->stats->transactions($a),
            'payouts' => CommissionPayout::query()->where('agent_id', $a->id)->orderByDesc('period_start')->get()
                ->map(fn (CommissionPayout $p) => AgentStats::payout($p, $a->code))->all(),
        ]);
    }

    public function suspend(Request $request, string $code): JsonResponse
    {
        return ApiResponse::ok(AgentPresenter::agent($this->manage->suspend($code, (string) $request->input('reason', ''))));
    }

    public function reactivate(string $code): JsonResponse
    {
        return ApiResponse::ok(AgentPresenter::agent($this->manage->reactivate($code)));
    }

    public function rate(Request $request, string $code): JsonResponse
    {
        $request->validate(['special_rate' => ['present', 'nullable']]);

        return ApiResponse::ok(AgentPresenter::agent($this->manage->setRate($code, $request->input('special_rate'))));
    }

    // ---------- halaman ejen review ----------

    /** GET /admin/agent-pages?status= */
    public function pages(Request $request, AgentPages $pages): JsonResponse
    {
        $status = $request->query('status');

        return ApiResponse::ok($pages->queue(is_string($status) && $status !== '' ? $status : null));
    }

    /** POST /admin/agent-pages/{code}/approve · /reject · /takedown · /restore */
    public function reviewPage(Request $request, string $code, string $action, AgentPages $pages): JsonResponse
    {
        $map = ['approve' => 'lulus', 'reject' => 'tolak', 'takedown' => 'turunkan', 'restore' => 'pulihkan'];

        return ApiResponse::ok($pages->act($code, $map[$action], (string) $request->input('note', '')));
    }
}
