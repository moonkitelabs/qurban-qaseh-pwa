<?php

namespace App\Http\Controllers\Api;

use App\Actions\Agents\AgentPages;
use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\Programme;
use App\Models\ReferralClick;
use App\Models\ReferralLink;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Public: referral checks and the ejen page (§3.3). */
class ReferralController extends Controller
{
    /** GET /referrals/{code}?programme={slug} (records a click) · ?validate_only=1 (no click) */
    public function check(Request $request, string $code): JsonResponse
    {
        $c = strtoupper(trim($code));
        $a = Agent::query()->where('code', $c)->where('status', 'aktif')
            ->whereDoesntHave('page', fn ($q) => $q->where('status', 'diturunkan'))->first();
        if (! $a) {
            return ApiResponse::ok(['valid' => false, 'code' => $c, 'org_name' => null]);
        }
        if (! $request->boolean('validate_only')) {
            $slug = $request->query('programme');
            $pid = is_string($slug) && $slug !== '' ? Programme::query()->where('slug', $slug)->value('id') : null;
            $link = ReferralLink::query()->where('agent_id', $a->id)->where('programme_id', $pid)->first()
                ?? ReferralLink::query()->where('agent_id', $a->id)->whereNull('programme_id')->first();
            $link?->increment('clicks');
            $salt = (string) config('app.key');
            ReferralClick::query()->create([
                'agent_id' => $a->id, 'programme_id' => $pid,
                'ip_hash' => hash('sha256', $salt.$request->ip()), 'ua_hash' => hash('sha256', $salt.$request->userAgent()),
            ]);
        }

        return ApiResponse::ok(['valid' => true, 'code' => $c, 'org_name' => $a->org_name]);
    }

    /** GET /agents/{code}/page?programme={slug}: public and cacheable; no click. */
    public function page(Request $request, string $code, AgentPages $pages): JsonResponse
    {
        $slug = $request->query('programme');

        return ApiResponse::ok($pages->publicPage($code, is_string($slug) ? $slug : null))
            ->header('Cache-Control', 'public, max-age=60');
    }
}
