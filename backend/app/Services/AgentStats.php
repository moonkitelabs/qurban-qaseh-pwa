<?php

namespace App\Services;

use App\Models\Agent;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\CommissionPayout;
use App\Models\Programme;
use App\Models\ReferralLink;
use App\Support\Text;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Figures shared by the ejen portal, Admin and Penganjur (ports of agentPerformance, linkViews, transactions and
 * summariseCommissions in the mock), so every portal shows the same totals. Season = the current season's programmes.
 */
class AgentStats
{
    public function __construct(private SettingsStore $settings, private CommissionRates $rates) {}

    /** @return list<string> */
    public function seasonProgrammeIds(): array
    {
        return Programme::query()->where('season', $this->settings->seasonCode())->pluck('id')->all();
    }

    /** @return array{earned_sen: int, paid_sen: int, outstanding_sen: int, reversed_sen: int, accrued_sen: int, scheduled_sen: int, count: int} */
    public function commissionTotals(?string $agentId = null): array
    {
        $t = ['earned_sen' => 0, 'paid_sen' => 0, 'outstanding_sen' => 0, 'reversed_sen' => 0, 'accrued_sen' => 0, 'scheduled_sen' => 0, 'count' => 0];
        $q = Commission::query()->selectRaw('status, SUM(amount_sen) AS s, COUNT(*) AS n')->groupBy('status');
        if ($agentId !== null) {
            $q->where('agent_id', $agentId);
        }
        foreach ($q->get() as $row) {
            $s = (int) $row->getAttribute('s');
            if ($row->status === 'ditarik_balik') {
                $t['reversed_sen'] += $s;

                continue;
            }
            $t['count'] += (int) $row->getAttribute('n');
            $t['earned_sen'] += $s;
            if ($row->status === 'dibayar') {
                $t['paid_sen'] += $s;
            } else {
                $t['outstanding_sen'] += $s;
                $t[$row->status === 'terkumpul' ? 'accrued_sen' : 'scheduled_sen'] += $s;
            }
        }

        return $t;
    }

    public function performance(Agent $a): array
    {
        $season = $this->seasonProgrammeIds();
        $started = Booking::query()->where('agent_id', $a->id)->whereIn('programme_id', $season);
        $paid = (clone $started)->where('status', 'dibayar');
        $paidCount = (clone $paid)->count();
        $clicks = (int) ReferralLink::query()->where('agent_id', $a->id)->sum('clicks');
        $t = $this->commissionTotals($a->id);

        return [
            'code' => $a->code, 'org_name' => $a->org_name, 'org_type' => $a->org_type, 'status' => $a->status,
            'rate' => $this->rates->ratePercent($a), 'clicks' => $clicks, 'bookings_started' => (clone $started)->count(),
            'paid_bookings' => $paidCount, 'sales_sen' => (int) (clone $paid)->sum('amount_sen'),
            'conversion_pct' => $clicks ? round($paidCount / $clicks * 100, 2) : 0,
            'customers' => (clone $paid)->distinct()->count('customer_id'),
            'commission_outstanding_sen' => $t['outstanding_sen'], 'commission_paid_sen' => $t['paid_sen'],
        ];
    }

    /** One all-programmes link plus one per open programme. */
    public function ensureLinks(Agent $a): void
    {
        $ids = [null, ...Programme::query()->where('status', 'dibuka')->pluck('id')->all()];
        foreach ($ids as $pid) {
            ReferralLink::query()->firstOrCreate(['agent_id' => $a->id, 'programme_id' => $pid], ['id' => 'lnk_'.strtolower((string) Str::ulid())]);
        }
    }

    /** @return list<array<string, mixed>> */
    public function linkViews(Agent $a): array
    {
        $season = $this->seasonProgrammeIds();
        $open = Programme::query()->where('status', 'dibuka')->get()->keyBy('id');
        $rows = [];
        foreach (ReferralLink::query()->where('agent_id', $a->id)->get() as $l) {
            if ($l->programme_id !== null && ! $open->has($l->programme_id)) {
                continue;
            }
            /** @var Programme|null $p */
            $p = $l->programme_id ? $open[$l->programme_id] : null;
            $started = Booking::query()->where('agent_id', $a->id)->whereIn('programme_id', $season)
                ->when($p, fn ($q) => $q->where('programme_id', $p?->id));
            $paid = (clone $started)->where('status', 'dibayar');
            $path = $p ? "/e/{$a->code}/{$p->slug}" : "/e/{$a->code}";
            $rows[] = [
                'id' => $l->id, 'agent_code' => $a->code, 'programme_slug' => $p?->slug, 'clicks' => $l->clicks,
                'path' => $path, 'url' => Text::siteUrl($path), 'programme_title' => $p?->title,
                'bookings_started' => (clone $started)->count(), 'paid_bookings' => (clone $paid)->count(), 'sales_sen' => (int) (clone $paid)->sum('amount_sen'),
            ];
        }
        usort($rows, fn ($x, $y) => $x['programme_slug'] === null ? -1 : ($y['programme_slug'] === null ? 1 : strcmp($x['programme_slug'], $y['programme_slug'])));

        return $rows;
    }

    /**
     * Referred bookings for the ejen. Deliberately no personal data: no customer, participant or contact field.
     *
     * @return list<array<string, mixed>>
     */
    public function transactions(Agent $a, array $filters = []): array
    {
        $q = Booking::query()->with('programme:id,title')->where('agent_id', $a->id)->whereIn('programme_id', $this->seasonProgrammeIds())
            ->where('status', '!=', 'menunggu_bayaran')->orderByDesc('created_at');
        if (! empty($filters['status'])) {
            $q->where('status', $filters['status']);
        }
        if (! empty($filters['programme_id'])) {
            $q->where('programme_id', $filters['programme_id']);
        }
        $bookings = $q->get();
        $coms = Commission::query()->whereIn('booking_ref', $bookings->pluck('ref'))->get()->keyBy('booking_ref');

        return $bookings->map(function (Booking $b) use ($coms) {
            /** @var Commission|null $c */
            $c = $coms[$b->ref] ?? null;

            return [
                'date' => ($b->paid_at ?? $b->created_at)->toIso8601String(), 'ref' => $b->ref, 'programme_title' => $b->programme->title,
                'package_type' => $b->package_type, 'quantity' => $b->quantity, 'amount_sen' => $b->amount_sen, 'status' => $b->status,
                'commission_sen' => $c && $b->status === 'dibayar' ? $c->amount_sen : ($c && $c->status === 'ditarik_balik' ? 0 : null),
                'commission_status' => $c?->status,
            ];
        })->values()->all();
    }

    public static function payout(CommissionPayout $p, string $agentCode): array
    {
        return [
            'id' => $p->id, 'agent_code' => $agentCode, 'period_start' => $p->period_start?->toDateString(), 'period_end' => $p->period_end?->toDateString(),
            'amount_sen' => $p->amount_sen, 'booking_count' => $p->booking_count, 'status' => $p->status,
            'scheduled_for' => $p->scheduled_for?->toIso8601String(), 'paid_at' => $p->paid_at?->toIso8601String(), 'bank_ref' => $p->bank_ref,
        ];
    }

    /** Payouts are made on the 5th of each month (10:00). */
    public static function nextPayoutDate(?Carbon $now = null): string
    {
        $now ??= now();
        $d = $now->copy()->startOfMonth()->setDay(5)->setTime(10, 0);
        if ($now->day >= 5) {
            $d->addMonthNoOverflow();
        }

        return $d->toIso8601String();
    }
}
