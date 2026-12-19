<?php

namespace App\Http\Controllers\Api;

use App\Actions\Payouts\Payouts;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Commission;
use App\Models\CommissionPayout;
use App\Presenters\OpsPresenter;
use App\Services\SettingsStore;
use App\Support\Actor;
use App\Support\ApiResponse;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Commission payouts (§3.8). */
class PayoutController extends Controller
{
    public function index(): JsonResponse
    {
        return ApiResponse::ok(CommissionPayout::query()->with('agent')->get()
            ->sortBy([['period_start', 'desc'], fn ($a, $b) => strcmp($a->agent->code, $b->agent->code)])
            ->values()->map(fn (CommissionPayout $p) => OpsPresenter::payout($p))->all());
    }

    public function generate(Payouts $payouts): JsonResponse
    {
        return ApiResponse::ok($payouts->generate());
    }

    public function record(Request $request, string $id, Payouts $payouts): JsonResponse
    {
        $d = $request->validate(['paid_at' => ['required', 'date'], 'bank_ref' => ['present', 'nullable', 'string', 'max:80']]);

        return ApiResponse::ok(OpsPresenter::payout($payouts->record($id, $d['paid_at'], (string) $d['bank_ref'])));
    }

    public function markAllPaid(Request $request, Payouts $payouts): JsonResponse
    {
        $d = $request->validate(['paid_at' => ['required', 'date'], 'bank_ref_prefix' => ['nullable', 'string', 'max:40']]);

        return ApiResponse::ok($payouts->markAllPaid($d['paid_at'], trim((string) ($d['bank_ref_prefix'] ?? ''))));
    }

    /** GET /penganjur/payouts/{id}/statement: Penganjur, Admin, or the owning ejen. */
    public function statement(string $id, SettingsStore $settings): JsonResponse
    {
        $p = CommissionPayout::query()->with('agent')->find($id);
        $user = Actor::user();
        if (! $p || ($user->role === 'agen' && $p->agent_id !== $user->agent_id)) {
            throw ApiException::notFound('Penyata tidak dijumpai.');
        }
        $lines = Commission::query()->with('booking.programme')->where('payout_id', $p->id)->orderBy('earned_at')->get()
            ->map(fn (Commission $c) => ['ref' => $c->booking_ref, 'date' => $c->earned_at?->toIso8601String(), 'programme_title' => $c->booking->programme->title,
                'base_sen' => $c->base_sen, 'rate' => Money::bpToPercent($c->rate_bp), 'amount_sen' => $c->amount_sen])->all();
        $org = $settings->group('organiser');

        return ApiResponse::ok(['payout' => OpsPresenter::payout($p), 'lines' => $lines, 'organiser' => [
            'name' => $org['name'] ?? '', 'registration_no' => $org['registration_no'] ?? '', 'licence_no' => $org['licence_no'] ?? '',
            'address' => $org['address'] ?? '', 'email' => $org['email'] ?? '', 'phone' => $org['phone'] ?? '', 'bank_account_masked' => $org['bank_account_masked'] ?? '',
        ]]);
    }
}
