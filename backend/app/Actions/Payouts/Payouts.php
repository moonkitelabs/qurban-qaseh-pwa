<?php

namespace App\Actions\Payouts;

use App\Exceptions\ApiException;
use App\Models\Agent;
use App\Models\Commission;
use App\Models\CommissionPayout;
use App\Services\AuditLogger;
use App\Services\SettingsStore;
use App\Services\StaffMailer;
use App\Support\Fmt;
use App\Support\Sequence;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Monthly commission payouts (§3.8; frontend/src/api/mock/commissions.ts). */
class Payouts
{
    public function __construct(private AuditLogger $audit, private SettingsStore $settings, private StaffMailer $mailer) {}

    /** Last month's accrued commission per agent; below the minimum it rolls over. @return array{created: int, rolled_over: list<string>} */
    public function generate(): array
    {
        return DB::transaction(function () {
            $now = now();
            $periodStart = $now->copy()->subMonthNoOverflow()->startOfMonth();
            $periodEnd = $now->copy()->subMonthNoOverflow()->endOfMonth();
            $minimum = (int) $this->settings->get('commission', 'minimum_payout_sen', 10000);
            $created = 0;
            $rolledOver = [];
            foreach (Agent::query()->orderBy('code')->get() as $a) {
                $lines = Commission::query()->where('agent_id', $a->id)->where('status', 'terkumpul')
                    ->where('earned_at', '<=', $periodEnd)->lockForUpdate()->get();
                if ($lines->isEmpty()) {
                    continue;
                }
                $amount = (int) $lines->sum('amount_sen');
                if ($amount < $minimum) {
                    $rolledOver[] = $a->code;

                    continue;
                }
                $id = sprintf('BK-%d-%03d', $now->year, Sequence::next("payout-{$now->year}"));
                CommissionPayout::query()->create([
                    'id' => $id, 'agent_id' => $a->id, 'period_start' => $periodStart->toDateString(), 'period_end' => $periodEnd->toDateString(),
                    'amount_sen' => $amount, 'booking_count' => $lines->count(), 'status' => 'dijadualkan',
                    'scheduled_for' => $now->copy()->startOfMonth()->setDay(25)->setTime(10, 0),
                ]);
                Commission::query()->whereIn('id', $lines->pluck('id'))->update(['status' => 'dalam_bayaran', 'payout_id' => $id]);
                $created++;
            }
            $this->audit->record('Jana bayaran komisen', "{$created} bayaran dijadualkan".($rolledOver ? ' · bawa ke bulan depan: '.implode(', ', $rolledOver) : ''));

            return ['created' => $created, 'rolled_over' => $rolledOver];
        });
    }

    public function record(string $id, string $paidAt, string $bankRef): CommissionPayout
    {
        if (trim($bankRef) === '') {
            throw ApiException::validation(['bank_ref' => 'Wajib'], 'Masukkan rujukan bank.');
        }
        $p = DB::transaction(function () use ($id, $paidAt, $bankRef) {
            $p = CommissionPayout::query()->lockForUpdate()->find($id);
            if (! $p) {
                throw ApiException::notFound('Bayaran tidak dijumpai.');
            }
            $this->markPaid($p, $paidAt, trim($bankRef));
            $this->audit->record("Rekod bayaran komisen {$id}", "{$p->agent->code} · rujukan bank {$p->bank_ref}", $p);

            return $p;
        });
        $this->notify($p);

        return $p;
    }

    /** @return array{updated: int} */
    public function markAllPaid(string $paidAt, string $prefix): array
    {
        $due = DB::transaction(function () use ($paidAt, $prefix) {
            $due = CommissionPayout::query()->where('status', 'dijadualkan')->orderBy('id')->lockForUpdate()->get();
            foreach ($due->values() as $i => $p) {
                $this->markPaid($p, $paidAt, ($prefix !== '' ? $prefix : 'IBG').'-'.str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT));
            }
            $this->audit->record('Tandakan semua bayaran komisen sebagai dibayar', "{$due->count()} bayaran");

            return $due;
        });
        foreach ($due as $p) {
            $this->notify($p);
        }

        return ['updated' => $due->count()];
    }

    private function markPaid(CommissionPayout $p, string $paidAt, string $bankRef): void
    {
        $p->update(['status' => 'dibayar', 'paid_at' => Carbon::parse($paidAt), 'bank_ref' => $bankRef]);
        Commission::query()->where('payout_id', $p->id)->update(['status' => 'dibayar']);
    }

    private function notify(CommissionPayout $p): void
    {
        $a = $p->agent;
        $this->mailer->send($a->contact_email, 'bayaran_komisen', "Komisen {$p->id} telah dibayar", [
            'agent' => $a, 'rows' => [['Rujukan', $p->id], ['Tempoh', Fmt::range($p->period_start, $p->period_end)], ['Jumlah', Fmt::money($p->amount_sen)],
                ['Tarikh bayaran', Fmt::date($p->paid_at)], ['Rujukan bank', (string) $p->bank_ref]],
            'statementUrl' => rtrim((string) config('korban.brand.site_url'), '/')."/agen/bayaran/{$p->id}",
        ]);
    }
}
