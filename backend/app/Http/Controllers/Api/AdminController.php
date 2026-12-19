<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Mail\OtpMail;
use App\Models\Agent;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\Implementer;
use App\Models\Payment;
use App\Models\User;
use App\Services\AgentStats;
use App\Services\AuditLogger;
use App\Services\OtpService;
use App\Services\SettingsStore;
use App\Services\StaffMailer;
use App\Support\Actor;
use App\Support\ApiResponse;
use App\Support\Contrast;
use App\Support\Csv;
use App\Support\ListQuery;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/** Platform Admin (§3.9): summary, users, transactions, commission settings, settings groups, audit log. */
class AdminController extends Controller
{
    private const MONTHS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

    private const GROUP_LABEL = ['payment' => 'bayaran', 'contact' => 'hubungan', 'platform' => 'platform', 'organiser' => 'penganjur', 'commission' => 'komisen', 'branding' => 'jenama'];

    public function __construct(private SettingsStore $settings, private AuditLogger $audit, private AgentStats $stats) {}

    /** GET /admin/summary */
    public function summary(): JsonResponse
    {
        $season = $this->stats->seasonProgrammeIds();
        $sb = Booking::query()->whereIn('programme_id', $season)->get(['ref', 'status', 'amount_sen', 'source', 'paid_at']);
        $paid = $sb->where('status', 'dibayar');
        $collected = (int) $paid->sum('amount_sen');
        $fromAgents = (int) $paid->where('source', 'rujukan_agen')->sum('amount_sen');
        $months = [];
        for ($i = 3; $i >= 0; $i--) {
            $m = now()->startOfMonth()->subMonthsNoOverflow($i);
            $months[] = ['month' => self::MONTHS[$m->month - 1].' '.$m->year,
                'sales_sen' => (int) $paid->filter(fn ($b) => $b->paid_at?->format('Y-m') === $m->format('Y-m'))->sum('amount_sen')];
        }
        $split = PenganjurController::customerSplit($season);

        return ApiResponse::ok([
            'collected_sen' => $collected, 'bookings' => $sb->count(), 'paid_bookings' => $paid->count(),
            'unique_customers' => $split['unique'], 'returning_customers' => $split['returning'],
            'agent_share_pct' => $collected ? round($fromAgents / $collected * 100, 2) : 0,
            'pending_applications' => Agent::query()->where('status', 'menunggu')->count(),
            'commission_outstanding_sen' => $this->stats->commissionTotals()['outstanding_sen'],
            'by_month' => $months,
            'by_source' => [['label' => 'Carian / terus', 'sales_sen' => $collected - $fromAgents], ['label' => 'Rujukan ejen', 'sales_sen' => $fromAgents]],
            'recent' => AuditLog::query()->orderByDesc('created_at')->orderByDesc('id')->limit(8)->get()->map(fn (AuditLog $a) => $a->toApi())->all(),
            'health' => $this->health(),
        ]);
    }

    /** @return list<array{name: string, status: string, detail: string}> */
    private function health(): array
    {
        $pay = $this->settings->group('payment');
        $db = 'Beroperasi';
        try {
            DB::select('select 1');
        } catch (Throwable) {
            $db = 'Gangguan';
        }
        $failedJobs = DB::table('failed_jobs')->where('failed_at', '>', now()->subDay())->count();
        $pending = DB::table('jobs')->count();

        return [
            ['name' => 'Gerbang bayaran', 'status' => 'Beroperasi', 'detail' => (($pay['gateway_mode'] ?? 'sandbox') === 'sandbox' ? 'Mod sandbox' : 'Mod live').' · '.config('services.payments.gateway').' · FPX & DuitNow QR'],
            ['name' => 'Perkhidmatan e-mel', 'status' => $failedJobs ? 'Perlu perhatian' : 'Beroperasi', 'detail' => "{$pending} dalam baris gilir · {$failedJobs} gagal dalam 24 jam"],
            ['name' => 'Storan media', 'status' => 'Beroperasi', 'detail' => config('filesystems.default') === 'spaces' ? 'Spaces SGP1 · peribadi' : 'Storan tempatan'],
            ['name' => 'Pangkalan data', 'status' => $db, 'detail' => 'MySQL'],
        ];
    }

    // ---------- users ----------

    public static function user(User $u): array
    {
        $linked = match ($u->role) {
            'agen' => $u->agent_id ? Agent::query()->whereKey($u->agent_id)->value('code') : null,
            'pelaksana' => $u->implementer_id,
            default => null,
        };

        return ['id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'role' => $u->role, 'linked_id' => $linked,
            'active' => (bool) $u->is_active, 'last_login_at' => $u->last_login_at?->toIso8601String()];
    }

    public function users(): JsonResponse
    {
        return ApiResponse::ok(User::query()->orderBy('role')->orderBy('name')->get()->map(fn (User $u) => self::user($u))->all());
    }

    /** POST /admin/users { name, email, role, linked_id }: emails a set-password link. */
    public function inviteUser(Request $request, StaffMailer $mailer): JsonResponse
    {
        $d = $request->validate(['name' => ['required', 'string', 'max:160'], 'email' => ['required', 'email', 'max:255'],
            'role' => ['required', 'in:admin,penganjur,agen,pelaksana'], 'linked_id' => ['nullable', 'string', 'max:40']]);
        $email = mb_strtolower(trim($d['email']));
        if (User::query()->where('email', $email)->exists()) {
            throw ApiException::validation(['email' => 'Telah wujud'], 'E-mel telah didaftarkan.');
        }
        $agentId = null;
        $implementerId = null;
        if ($d['role'] === 'agen') {
            $agentId = Agent::query()->where('code', strtoupper((string) ($d['linked_id'] ?? '')))->value('id');
            if (! $agentId) {
                throw ApiException::validation(['linked_id' => 'Kod ejen tidak dijumpai'], 'Pilih ejen untuk akaun ini.');
            }
        }
        if ($d['role'] === 'pelaksana') {
            $implementerId = Implementer::query()->whereKey((string) ($d['linked_id'] ?? ''))->value('id');
            if (! $implementerId) {
                throw ApiException::validation(['linked_id' => 'Pelaksana tidak dijumpai'], 'Pilih pelaksana untuk akaun ini.');
            }
        }
        $u = User::query()->create(['name' => $d['name'], 'email' => $email, 'role' => $d['role'], 'agent_id' => $agentId, 'implementer_id' => $implementerId,
            'password' => Hash::make(Str::random(40)), 'is_active' => true]);
        $this->audit->record("Jemput pengguna {$email}", "Peranan: {$d['role']}", $u);
        $mailer->invite($u);

        return ApiResponse::created(self::user($u));
    }

    public function setActive(string $id, bool $active): JsonResponse
    {
        $u = $this->findUser($id);
        if (! $active && $u->id === Actor::user()->id) {
            throw ApiException::conflict('Anda tidak boleh menyahaktifkan akaun sendiri.');
        }
        $u->update(['is_active' => $active]);
        if (! $active) {
            $u->tokens()->delete();
        }
        $this->audit->record(($active ? 'Aktifkan' : 'Nyahaktifkan')." pengguna {$u->email}", $u->role, $u);

        return ApiResponse::ok(self::user($u));
    }

    public function activate(string $id): JsonResponse
    {
        return $this->setActive($id, true);
    }

    public function deactivate(string $id): JsonResponse
    {
        return $this->setActive($id, false);
    }

    /** POST /admin/users/{id}/reset: emails a set-password link; existing sessions end when it is used. */
    public function reset(string $id, StaffMailer $mailer): JsonResponse
    {
        $u = $this->findUser($id);
        $mailer->reset($u);
        $this->audit->record("Set semula akses {$u->email}", 'Pautan set semula dihantar', $u);

        return ApiResponse::ok(['sent_to' => $u->email]);
    }

    private function findUser(string $id): User
    {
        $u = User::query()->find($id);
        if (! $u) {
            throw ApiException::notFound('Pengguna tidak dijumpai.');
        }

        return $u;
    }

    // ---------- transactions ----------

    /** GET /admin/transactions (+ totals; CSV with ?format=csv) */
    public function transactions(Request $request): JsonResponse|Response
    {
        $q = ListQuery::from($request);
        $query = Payment::query()->join('bookings', 'bookings.ref', '=', 'payments.booking_ref')
            ->leftJoin('customers', 'customers.id', '=', 'bookings.customer_id')->join('programmes', 'programmes.id', '=', 'bookings.programme_id')
            ->select(['payments.*', 'bookings.programme_id', 'bookings.source', 'bookings.agent_code', 'bookings.status as booking_status',
                'customers.name as customer_name', 'customers.email as customer_email', 'bookings.payer_name', 'bookings.payer_email', 'programmes.title as programme_title']);
        foreach (['programme_id' => 'bookings.programme_id', 'method' => 'payments.method', 'source' => 'bookings.source', 'agent_code' => 'bookings.agent_code', 'status' => 'payments.status'] as $f => $col) {
            if ($v = $q->filter($f)) {
                $query->where($col, $v);
            }
        }
        if ($from = $q->filter('from')) {
            $query->where('payments.created_at', '>=', $from);
        }
        if ($to = $q->filter('to')) {
            $query->whereDate('payments.created_at', '<=', $to);
        }
        if ($q->search) {
            $t = '%'.mb_strtolower($q->search).'%';
            $query->where(fn ($w) => $w->whereRaw('LOWER(payments.booking_ref) LIKE ?', [$t])->orWhereRaw('LOWER(customers.name) LIKE ?', [$t])
                ->orWhereRaw('LOWER(customers.email) LIKE ?', [$t])->orWhereRaw('LOWER(payments.gateway_ref) LIKE ?', [$t]));
        }
        $totalsQuery = (clone $query)->where('payments.status', 'berjaya')->where('bookings.status', 'dibayar');
        $totalsQuery->getQuery()->columns = null;
        $totals = $totalsQuery->selectRaw('COALESCE(SUM(payments.amount_sen), 0) AS s, COUNT(*) AS n')->first();
        $q->applySort($query, ['created_at' => 'payments.created_at', 'amount_sen' => 'payments.amount_sen', 'booking_ref' => 'payments.booking_ref'], '-created_at');
        $row = fn (Payment $p) => [
            'id' => $p->id, 'booking_ref' => $p->booking_ref, 'amount_sen' => $p->amount_sen, 'method' => $p->method, 'bank' => $p->bank,
            'gateway_ref' => (string) $p->gateway_ref, 'created_at' => $p->created_at->toIso8601String(), 'status' => $p->status,
            'customer_name' => $p->getAttribute('customer_name') ?? $p->getAttribute('payer_name'), 'customer_email' => $p->getAttribute('customer_email') ?? $p->getAttribute('payer_email'),
            'programme_title' => $p->getAttribute('programme_title'), 'programme_id' => $p->getAttribute('programme_id'), 'source' => $p->getAttribute('source'),
            'agent_code' => $p->getAttribute('agent_code'), 'booking_status' => $p->getAttribute('booking_status'),
        ];
        if ($q->csv) {
            return Csv::stream('transaksi.csv', ['Masa', 'Rujukan', 'Pelanggan', 'Program', 'Kaedah', 'Bank', 'Amaun (RM)', 'Status bayaran', 'Sumber', 'Kod ejen', 'Rujukan gerbang'],
                $query->get()->map(function (Payment $p) use ($row) {
                    $r = $row($p);

                    return [$r['created_at'], $r['booking_ref'], $r['customer_name'], $r['programme_title'], $r['method'], $r['bank'] ?? '',
                        number_format($r['amount_sen'] / 100, 2, '.', ''), $r['status'], $r['source'], $r['agent_code'] ?? '', $r['gateway_ref']];
                })->all());
        }
        $page = $query->paginate($q->perPage, ['*'], 'page', $q->page);
        $page->setCollection($page->getCollection()->map($row));

        return ApiResponse::paginated($page, null, ['totals' => ['paid_sen' => (int) $totals?->getAttribute('s'), 'count' => (int) $totals?->getAttribute('n')]]);
    }

    // ---------- commission settings ----------

    public function commissionSettings(): JsonResponse
    {
        return ApiResponse::ok([...$this->settings->group('commission'),
            'special_rates' => Agent::query()->whereNotNull('special_rate_bp')->orderBy('code')->get()
                ->map(fn (Agent $a) => ['code' => $a->code, 'org_name' => $a->org_name, 'rate' => Money::bpToPercent((int) $a->special_rate_bp)])->all()]);
    }

    /** PUT /admin/commission-settings: future commissions only. */
    public function updateCommissionSettings(Request $request): JsonResponse
    {
        $d = $request->validate(['default_rate' => ['nullable', 'numeric'], 'minimum_payout_sen' => ['nullable', 'integer', 'min:0']]);
        if (isset($d['default_rate']) && ($d['default_rate'] < 0 || $d['default_rate'] > 30)) {
            throw ApiException::validation(['default_rate' => 'Kadar mesti antara 0% dan 30%.'], 'Kadar mesti antara 0% dan 30%.');
        }
        $before = $this->settings->group('commission');
        $values = array_filter(['default_rate' => isset($d['default_rate']) ? $d['default_rate'] + 0 : null, 'minimum_payout_sen' => $d['minimum_payout_sen'] ?? null], fn ($v) => $v !== null);
        $this->settings->put('commission', $values, Actor::user()->id);
        if (isset($values['default_rate']) && $values['default_rate'] != $before['default_rate']) {
            $this->audit->record("Tukar kadar komisen {$before['default_rate']}% → {$values['default_rate']}%", 'Kadar lalai · terpakai untuk komisen akan datang sahaja');
        }
        if (isset($values['minimum_payout_sen']) && $values['minimum_payout_sen'] != $before['minimum_payout_sen']) {
            $this->audit->record('Tukar bayaran minimum komisen', 'RM '.($before['minimum_payout_sen'] / 100).' → RM '.($values['minimum_payout_sen'] / 100));
        }

        return ApiResponse::ok($this->settings->group('commission'));
    }

    // ---------- settings ----------

    public function settings(): JsonResponse
    {
        return ApiResponse::ok($this->settings->all());
    }

    /** PUT /admin/settings/{group} { values, confirm_code? } */
    public function updateSettings(Request $request, string $group, OtpService $otp): JsonResponse
    {
        if (! array_key_exists($group, self::GROUP_LABEL)) {
            throw ApiException::notFound();
        }
        $values = $request->input('values');
        if (! is_array($values)) {
            throw ApiException::validation(['values' => 'Wajib']);
        }
        $user = Actor::user();
        if (in_array($group, (array) config('korban.sensitive_settings'), true)) {
            $code = trim((string) $request->input('confirm_code', ''));
            if ($code === '') {
                Mail::to($user->email)->queue(new OtpMail($otp->issue('admin_confirm', $user->email), 'admin_confirm'));
                throw ApiException::confirmationRequired('Masukkan kod pengesahan untuk menyimpan tetapan bayaran.');
            }
            try {
                $otp->verify('admin_confirm', $user->email, $code);
            } catch (ApiException $e) {
                if ($e->errorCode === 'LOCKED_OUT') {
                    throw $e;
                }
                throw ApiException::confirmationRequired('Kod pengesahan tidak betul.');
            }
        }
        $defaults = (array) config("korban.settings_defaults.{$group}");
        $values = array_intersect_key($values, $defaults);
        if ($group === 'branding') {
            $problems = Contrast::problems((array) ($values['colors'] ?? []));
            if ($problems) {
                throw ApiException::validation($problems, 'Warna tidak mencapai kontras minimum 4.5:1.');
            }
        }
        $changed = $this->settings->put($group, $values, $user->id);
        $this->audit->record('Kemas kini tetapan '.self::GROUP_LABEL[$group], $changed ? 'Diubah: '.implode(', ', $changed) : 'Tiada perubahan');

        return ApiResponse::ok($this->settings->all());
    }

    // ---------- audit ----------

    public function auditLogs(Request $request): JsonResponse
    {
        $q = ListQuery::from($request);
        $query = AuditLog::query();
        if ($role = $q->filter('role')) {
            $query->where('actor_role', $role);
        }
        if ($q->search) {
            $t = '%'.mb_strtolower($q->search).'%';
            $query->where(fn ($w) => $w->whereRaw('LOWER(action) LIKE ?', [$t])->orWhereRaw('LOWER(detail) LIKE ?', [$t])->orWhereRaw('LOWER(actor_name) LIKE ?', [$t]));
        }
        $query->orderByDesc('created_at')->orderByDesc('id');
        $page = $query->paginate($q->perPage, ['*'], 'page', $q->page);
        $page->setCollection($page->getCollection()->map(fn (AuditLog $a) => $a->toApi()));

        return ApiResponse::paginated($page);
    }
}
