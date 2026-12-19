<?php

namespace App\Http\Controllers\Api;

use App\Actions\Bookings\RefundBooking;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\Customer;
use App\Models\DistributionReport;
use App\Models\Implementer;
use App\Models\Payment;
use App\Models\Programme;
use App\Models\StatusEvent;
use App\Models\User;
use App\Presenters\OpsPresenter;
use App\Services\AgentStats;
use App\Services\AuditLogger;
use App\Services\BookingMailer;
use App\Services\StaffMailer;
use App\Support\Actor;
use App\Support\ApiResponse;
use App\Support\Csv;
use App\Support\ListQuery;
use App\Support\Text;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/** Penganjur operations (§3.8). Read endpoints also serve Admin where the contract says so. */
class PenganjurController extends Controller
{
    public function __construct(private AgentStats $stats, private AuditLogger $audit) {}

    /** GET /penganjur/summary */
    public function summary(): JsonResponse
    {
        $season = $this->stats->seasonProgrammeIds();
        $sb = Booking::query()->whereIn('programme_id', $season)->get();
        $paid = $sb->where('status', 'dibayar');
        $collected = (int) $paid->sum('amount_sen');
        $agentSales = (int) $paid->where('source', 'rujukan_agen')->sum('amount_sen');
        $t = $this->stats->commissionTotals();
        $bySource = collect([['label' => 'Carian / terus', 'code' => null, 'sales_sen' => (int) $paid->where('source', 'carian_terus')->sum('amount_sen')]])
            ->merge(Agent::query()->whereIn('status', ['aktif', 'digantung'])->get()->map(fn (Agent $a) => [
                'label' => (string) preg_replace('/ Berhad$/', '', $a->org_name), 'code' => $a->code, 'sales_sen' => (int) $paid->where('agent_id', $a->id)->sum('amount_sen'),
            ]))->sortByDesc('sales_sen')->values()->all();
        $split = self::customerSplit($season);
        $ready = Animal::query()->whereIn('programme_id', $season)->where('status', 'penuh')->count();
        $failed = $sb->where('status', 'gagal')->filter(fn (Booking $b) => $b->created_at->gt(now()->subDays(7)))->count();
        $actions = [];
        if ($ready) {
            $actions[] = ['kind' => 'animal_ready', 'label' => "{$ready} haiwan penuh, sedia untuk disembelih", 'href' => '/penganjur/haiwan?status=penuh'];
        }
        if ($failed) {
            $actions[] = ['kind' => 'payment_failed', 'label' => "{$failed} bayaran gagal dalam 7 hari lepas", 'href' => '/penganjur/tempahan?status=gagal'];
        }
        foreach (DistributionReport::query()->where('reviewed', false)->orderBy('submitted_at')->get() as $r) {
            $actions[] = ['kind' => 'report_review', 'label' => "Laporan agihan perlu disemak: {$r->location}", 'href' => '/penganjur/laporan'];
        }

        return ApiResponse::ok([
            'collected_sen' => $collected,
            'shares_sold' => (int) $paid->where('package_type', '!=', 'kambing')->sum(fn (Booking $b) => $b->package_type === 'seekor_lembu' ? 7 : $b->quantity),
            'goats_sold' => (int) $paid->where('package_type', 'kambing')->sum('quantity'),
            'unique_customers' => $split['unique'], 'agent_share_sen' => $agentSales, 'agent_share_pct' => $collected ? round($agentSales / $collected * 100, 2) : 0,
            'commission_accrued_sen' => $t['earned_sen'], 'commission_unpaid_sen' => $t['outstanding_sen'], 'animals_ready' => $ready,
            'by_source' => $bySource, 'new_vs_returning' => ['new_customers' => $split['new'], 'returning_customers' => $split['returning']],
            'actions' => $actions,
            'programmes' => Programme::query()->with('packages')->whereIn('id', $season)->orderBy('created_at')->get()->map(fn (Programme $p) => [
                'id' => $p->id, 'title' => $p->title, 'status' => $p->status, 'sold' => (int) $p->packages->sum('sold'), 'quota' => (int) $p->packages->sum('quota'),
                'collected_sen' => (int) $paid->where('programme_id', $p->id)->sum('amount_sen'),
            ])->all(),
            'by_method' => array_map(fn ($m) => ['method' => $m, 'count' => $paid->where('payment_method', $m)->count(), 'amount_sen' => (int) $paid->where('payment_method', $m)->sum('amount_sen')], ['FPX', 'DuitNow QR']),
            'awaiting_payment' => $sb->where('status', 'menunggu_bayaran')->count(),
        ]);
    }

    /** Customers who paid this season, split into new and returning. @param list<string> $season @return array{unique: int, new: int, returning: int} */
    public static function customerSplit(array $season): array
    {
        $paid = Booking::query()->whereIn('status', ['dibayar', 'dipulangkan'])->get(['customer_id', 'programme_id']);
        $here = $paid->filter(fn ($b) => in_array($b->programme_id, $season, true))->pluck('customer_id')->unique();
        $earlier = $paid->reject(fn ($b) => in_array($b->programme_id, $season, true))->pluck('customer_id')->unique();
        $returning = $here->intersect($earlier)->count();

        return ['unique' => $here->count(), 'new' => $here->count() - $returning, 'returning' => $returning];
    }

    // ---------- bookings ----------

    /** GET /penganjur/bookings (CSV with ?format=csv) */
    public function bookings(Request $request): JsonResponse|Response
    {
        $q = ListQuery::from($request);
        $query = Booking::query()->with(['participants.animal', 'customer']);
        $pid = $q->filter('programme_id');
        $pid ? $query->where('programme_id', $pid) : $query->whereIn('programme_id', $this->stats->seasonProgrammeIds());
        foreach (['status' => 'status', 'method' => 'payment_method', 'source' => 'source', 'agent_code' => 'agent_code', 'customer_id' => 'customer_id'] as $f => $col) {
            if ($v = $q->filter($f)) {
                $query->where($col, $v);
            }
        }
        if ($from = $q->filter('from')) {
            $query->where('created_at', '>=', $from);
        }
        if ($to = $q->filter('to')) {
            $query->whereDate('created_at', '<=', $to);
        }
        if ($q->search) {
            $term = '%'.str_replace(['%', '_'], ['\%', '\_'], mb_strtolower($q->search)).'%';
            $query->where(fn ($w) => $w->whereRaw('LOWER(ref) LIKE ?', [$term])->orWhereRaw('LOWER(payer_name) LIKE ?', [$term])
                ->orWhereRaw('LOWER(payer_email) LIKE ?', [$term])->orWhereRaw('LOWER(payer_phone) LIKE ?', [$term])
                ->orWhereHas('customer', fn ($c) => $c->whereRaw('LOWER(name) LIKE ?', [$term])->orWhereRaw('LOWER(email) LIKE ?', [$term])->orWhereRaw('phone LIKE ?', [$term])));
        }
        $q->applySort($query, ['created_at' => 'created_at', 'amount_sen' => 'amount_sen', 'ref' => 'ref', 'paid_at' => 'paid_at', 'status' => 'status']);
        $titles = Programme::query()->pluck('title', 'id')->all();
        $row = fn (Booking $b, ?Commission $c) => OpsPresenter::bookingRow($b, $titles, $c);

        if ($q->csv) {
            $all = $query->get();
            $coms = Commission::query()->whereIn('booking_ref', $all->pluck('ref'))->get()->keyBy('booking_ref');

            return Csv::stream('tempahan.csv', ['Rujukan', 'Tarikh', 'Program', 'Pakej', 'Kuantiti', 'Jumlah (RM)', 'Status', 'Kaedah', 'Sumber', 'Kod ejen', 'Pelanggan', 'E-mel', 'Telefon', 'Nama peserta'],
                $all->map(function (Booking $b) use ($row, $coms) {
                    $r = $row($b, $coms[$b->ref] ?? null);

                    return [$r['ref'], $r['created_at'], $r['programme_title'], Text::PACKAGE_LABEL[$r['package_type']] ?? '', $r['quantity'], number_format($r['amount_sen'] / 100, 2, '.', ''),
                        $r['status'], $r['payment_method'], $r['source'], $r['agent_code'] ?? '', $r['customer_name'], $r['customer_email'], $r['customer_phone'],
                        implode('; ', array_column($r['participants'], 'name'))];
                })->all());
        }
        $page = $query->paginate($q->perPage, ['*'], 'page', $q->page);
        $coms = Commission::query()->whereIn('booking_ref', collect($page->items())->pluck('ref'))->get()->keyBy('booking_ref');
        $page->setCollection($page->getCollection()->map(fn (Booking $b) => $row($b, $coms[$b->ref] ?? null)));

        return ApiResponse::paginated($page);
    }

    /** GET /penganjur/bookings/{ref} */
    public function booking(string $ref): JsonResponse
    {
        return ApiResponse::ok($this->detail($this->find($ref)));
    }

    /** POST /penganjur/bookings/{ref}/refund { reason } */
    public function refund(Request $request, string $ref, RefundBooking $refund): JsonResponse
    {
        return ApiResponse::ok($this->detail($refund->handle($ref, (string) $request->input('reason', ''))));
    }

    /** POST /penganjur/bookings/{ref}/resend-email: the receipt when paid, else the status link. */
    public function resendEmail(string $ref, BookingMailer $mailer): JsonResponse
    {
        $b = $this->find($ref);
        $b->status === 'dibayar' ? $mailer->receipt($b) : $mailer->statusLink($b);
        $this->audit->record("Hantar semula e-mel {$b->ref}", $b->payer_email, $b);

        return ApiResponse::ok(['sent_to' => $b->payer_email]);
    }

    private function find(string $ref): Booking
    {
        $b = Booking::query()->find(strtoupper($ref));
        if (! $b) {
            throw ApiException::notFound('Tempahan tidak dijumpai.');
        }

        return $b;
    }

    private function detail(Booking $b): array
    {
        $b->refresh()->load(['participants.animal', 'customer']);
        $c = Commission::query()->where('booking_ref', $b->ref)->first();

        return [...OpsPresenter::bookingRow($b, [$b->programme_id => (string) Programme::query()->whereKey($b->programme_id)->value('title')], $c),
            'events' => StatusEvent::query()->where('subject_type', 'booking')->where('subject_id', $b->ref)->orderBy('at')->orderBy('id')->get()->map(fn ($e) => OpsPresenter::event($e))->all(),
            'payments' => Payment::query()->where('booking_ref', $b->ref)->orderBy('created_at')->get()->map(fn ($p) => OpsPresenter::payment($p))->all(),
            'commission' => $c ? OpsPresenter::commission($c, (string) $b->agent_code) : null,
        ];
    }

    // ---------- customers ----------

    /** GET /penganjur/customers · GET /admin/customers (read-only). CSV: email and phone only with marketing consent. */
    public function customers(Request $request): JsonResponse|Response
    {
        $q = ListQuery::from($request);
        $titles = Programme::query()->pluck('season', 'id')->all();
        $bookings = Booking::query()->orderBy('created_at')->get(['customer_id', 'programme_id', 'status', 'amount_sen', 'agent_code'])->groupBy('customer_id');
        $rows = Customer::query()->get()->map(function (Customer $c) use ($bookings, $titles) {
            $mine = $bookings[$c->id] ?? collect();
            $paid = $mine->where('status', 'dibayar');
            $seasons = $paid->map(fn ($b) => $titles[$b->programme_id] ?? null)->filter()->sort()->values();

            return [
                'id' => $c->id, 'name' => $c->name, 'email' => $c->email, 'phone' => $c->phone, 'marketing_consent' => (bool) $c->marketing_consent,
                'bookings' => $mine->count(), 'total_paid_sen' => (int) $paid->sum('amount_sen'), 'last_season' => $seasons->last(),
                'source' => $paid->first()->agent_code ?? $mine->first()->agent_code ?? 'carian_terus',
                'first_booking_at' => $c->first_booking_at?->toIso8601String(), 'last_booking_at' => $c->last_booking_at?->toIso8601String(),
            ];
        })->all();
        $source = $q->filter('source');
        $consent = $q->filter('consent');
        $seasonF = $q->filter('season');
        $rows = array_values(array_filter($rows, fn ($r) => (! $source || ($source === 'agen' ? $r['source'] !== 'carian_terus' : $r['source'] === $source))
            && (! $consent || ($consent === 'ya') === $r['marketing_consent']) && (! $seasonF || $r['last_season'] === $seasonF)));
        $rows = $q->sortRows($q->searchRows($rows, ['name', 'email', 'phone']), ['name', 'last_booking_at', 'first_booking_at', 'total_paid_sen', 'bookings'], '-last_booking_at');
        if ($q->csv) {
            return Csv::stream('pelanggan.csv', ['Nama', 'E-mel', 'Telefon', 'Persetujuan pemasaran', 'Tempahan', 'Jumlah dibayar (RM)', 'Musim terakhir', 'Sumber'],
                array_map(fn ($r) => [$r['name'], $r['marketing_consent'] ? $r['email'] : '', $r['marketing_consent'] ? $r['phone'] : '', $r['marketing_consent'] ? 'Ya' : 'Tidak',
                    $r['bookings'], number_format($r['total_paid_sen'] / 100, 2, '.', ''), $r['last_season'] ?? '', $r['source']], $rows));
        }

        return ApiResponse::paginatedArray($rows, $q);
    }

    // ---------- implementers ----------

    /** GET /penganjur/implementers */
    public function implementers(): JsonResponse
    {
        return ApiResponse::ok(Implementer::query()->with('programmes')->orderBy('name')->get()->map(function (Implementer $i) {
            $animals = Animal::query()->where('implementer_id', $i->id)->whereIn('programme_id', $i->programmes->pluck('id'));

            return [...OpsPresenter::implementer($i), 'programme_titles' => $i->programmes->pluck('title')->all(),
                'animals' => (clone $animals)->count(), 'slaughtered' => (clone $animals)->whereIn('status', ['disembelih', 'diagihkan'])->count()];
        })->all());
    }

    /** POST /penganjur/implementers: creates the Pelaksana login and emails the set-password link. */
    public function inviteImplementer(Request $request, StaffMailer $mailer): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'], 'country' => ['required', 'string', 'max:80'], 'contact_name' => ['required', 'string', 'max:160'],
            'contact_email' => ['required', 'email', 'max:255'], 'contact_phone' => ['required', 'string', 'max:30'],
            'programme_ids' => ['array'], 'programme_ids.*' => ['string', 'exists:programmes,id'],
        ]);
        $email = mb_strtolower(trim($data['contact_email']));
        if (User::query()->where('email', $email)->exists()) {
            throw ApiException::validation(['contact_email' => 'Telah wujud'], 'E-mel telah didaftarkan.');
        }
        [$imp, $user] = DB::transaction(function () use ($data, $email) {
            $imp = Implementer::query()->create(['id' => 'imp_'.strtolower((string) Str::ulid()), 'name' => $data['name'], 'country' => $data['country'],
                'contact_name' => $data['contact_name'], 'contact_email' => $email, 'contact_phone' => $data['contact_phone']]);
            $imp->programmes()->sync($data['programme_ids'] ?? []);
            $user = User::query()->create(['name' => $data['contact_name'], 'email' => $email, 'role' => 'pelaksana', 'implementer_id' => $imp->id,
                'password' => Hash::make(Str::random(40)), 'is_active' => true]);
            $this->audit->record("Jemput pelaksana {$data['name']}", "{$data['country']} · {$email}", $imp);

            return [$imp, $user];
        });
        $mailer->invite($user);

        return ApiResponse::created(OpsPresenter::implementer($imp));
    }

    /** PUT /penganjur/implementers/{id}/programmes */
    public function assignImplementer(Request $request, string $id): JsonResponse
    {
        $data = $request->validate(['programme_ids' => ['present', 'array'], 'programme_ids.*' => ['string', 'exists:programmes,id']]);
        $imp = Implementer::query()->find($id);
        if (! $imp) {
            throw ApiException::notFound('Pelaksana tidak dijumpai.');
        }
        $imp->programmes()->sync($data['programme_ids']);
        $this->audit->record("Tugaskan program kepada {$imp->name}", Programme::query()->whereIn('id', $data['programme_ids'])->pluck('title')->implode(', '), $imp);

        return ApiResponse::ok(OpsPresenter::implementer($imp->load('programmes')));
    }

    // ---------- reports ----------

    /** GET /penganjur/reports: unreviewed first, newest first. */
    public function reports(): JsonResponse
    {
        return ApiResponse::ok(DistributionReport::query()->with('programme')->orderBy('reviewed')->orderByDesc('submitted_at')->get()
            ->map(fn (DistributionReport $r) => OpsPresenter::report($r))->all());
    }

    /** POST /penganjur/reports/{id}/review: publishes the report to customers' status pages and emails them. */
    public function reviewReport(string $id, BookingMailer $mailer): JsonResponse
    {
        $r = DistributionReport::query()->find($id);
        if (! $r) {
            throw ApiException::notFound('Laporan tidak dijumpai.');
        }
        $first = ! $r->reviewed;
        $r->update(['reviewed' => true, 'reviewed_at' => now(), 'reviewed_by' => Actor::user()->id]);
        $this->audit->record('Semak & terbitkan laporan agihan', $r->location, $r);
        if ($first) {
            $animalIds = Animal::query()->whereIn('tag', $r->animal_tags ?? [])->pluck('id');
            Booking::query()->where('status', 'dibayar')->whereHas('participants', fn ($q) => $q->whereIn('animal_id', $animalIds))->get()
                ->each(fn (Booking $b) => $mailer->distributed($b, $r));
        }

        return ApiResponse::ok(OpsPresenter::report($r));
    }
}
