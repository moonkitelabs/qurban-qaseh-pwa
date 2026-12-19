<?php

namespace App\Http\Controllers\Api;

use App\Actions\Animals\AgihanNama;
use App\Actions\Animals\SetAnimalStatus;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Animal;
use App\Models\Programme;
use App\Presenters\OpsPresenter;
use App\Services\AgentStats;
use App\Services\Allocator;
use App\Services\AuditLogger;
use App\Support\Actor;
use App\Support\ApiResponse;
use App\Support\ListQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Penganjur animals and agihan nama (§3.8). */
class AnimalController extends Controller
{
    /** GET /penganjur/animals */
    public function index(Request $request, AgentStats $stats): JsonResponse
    {
        $q = ListQuery::from($request);
        $query = Animal::query()->with(['programme', 'implementer']);
        $pid = $q->filter('programme_id');
        $pid ? $query->where('programme_id', $pid) : $query->whereIn('programme_id', $stats->seasonProgrammeIds());
        if ($s = $q->filter('status')) {
            $query->where('status', $s);
        }
        if ($q->search) {
            $term = '%'.mb_strtolower($q->search).'%';
            $query->where(fn ($w) => $w->whereRaw('LOWER(tag) LIKE ?', [$term])->orWhereHas('programme', fn ($p) => $p->whereRaw('LOWER(title) LIKE ?', [$term])));
        }
        $q->applySort($query, ['tag' => 'tag', 'status' => 'status', 'shares_filled' => 'shares_filled', 'slaughter_day' => 'slaughter_day', 'created_at' => 'created_at'], 'tag');
        $page = $query->paginate($q->perPage, ['*'], 'page', $q->page);
        $page->setCollection($page->getCollection()->map(fn (Animal $a) => OpsPresenter::animalRow($a)));

        return ApiResponse::paginated($page);
    }

    /** POST /penganjur/animals { programme_id, type, local_cost } */
    public function store(Request $request, Allocator $allocator, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate(['programme_id' => ['required', 'string'], 'type' => ['required', 'in:lembu,kambing'], 'local_cost' => ['nullable', 'integer', 'min:0']]);
        $a = DB::transaction(function () use ($data, $allocator, $audit) {
            $p = Programme::query()->lockForUpdate()->find($data['programme_id']);
            if (! $p) {
                throw ApiException::notFound('Program tidak dijumpai.');
            }
            $a = $allocator->newAnimal($p, $data['type']);
            $a->update(['local_cost' => $data['local_cost'] ?? null, 'slaughter_day' => $p->slaughter_start?->toDateString()]);
            $audit->record("Tambah haiwan {$a->tag}", $p->title, $a);

            return $a;
        });

        return ApiResponse::created(OpsPresenter::animal($a->refresh()));
    }

    /** PATCH /penganjur/animals/{tag}/status: forward only; payers emailed on slaughter. */
    public function status(Request $request, string $tag, SetAnimalStatus $set): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:mengisi,penuh,disembelih,diagihkan']]);

        return ApiResponse::ok(OpsPresenter::animalRow($set->handle($this->find($tag), $data['status'], Actor::name())));
    }

    /** GET /penganjur/animals/{tag}/lafaz: names only. */
    public function lafaz(string $tag): JsonResponse
    {
        $a = $this->find($tag);

        return ApiResponse::ok(['animal' => OpsPresenter::animalRow($a), 'names' => array_map(fn ($n, $i) => [
            'n' => $n['share_no'] ?? $i + 1, 'name' => $n['name'], 'booking_ref' => $n['booking_ref'],
        ], $names = OpsPresenter::namesOn($a), array_keys($names))]);
    }

    public function allocation(string $tag, AgihanNama $agihan): JsonResponse
    {
        return ApiResponse::ok($agihan->view($tag));
    }

    public function move(Request $request, AgihanNama $agihan): JsonResponse
    {
        $d = $request->validate(['booking_ref' => ['required', 'string'], 'index' => ['required', 'integer', 'min:0'], 'to_tag' => ['required', 'string']]);

        return ApiResponse::ok($agihan->move($d['booking_ref'], (int) $d['index'], $d['to_tag']));
    }

    public function swap(Request $request, AgihanNama $agihan): JsonResponse
    {
        $d = $request->validate(['a.booking_ref' => ['required', 'string'], 'a.index' => ['required', 'integer', 'min:0'], 'b.booking_ref' => ['required', 'string'], 'b.index' => ['required', 'integer', 'min:0']]);

        return ApiResponse::ok($agihan->swap($d['a']['booking_ref'], (int) $d['a']['index'], $d['b']['booking_ref'], (int) $d['b']['index']));
    }

    public function moveBooking(Request $request, AgihanNama $agihan): JsonResponse
    {
        $d = $request->validate(['booking_ref' => ['required', 'string'], 'to_tag' => ['required', 'string']]);

        return ApiResponse::ok($agihan->moveBooking($d['booking_ref'], $d['to_tag']));
    }

    public function empty(string $tag, AgihanNama $agihan): JsonResponse
    {
        return ApiResponse::ok($agihan->empty($tag));
    }

    public function destroy(string $tag, AgihanNama $agihan): Response
    {
        $agihan->delete($tag);

        return ApiResponse::noContent();
    }

    private function find(string $tag): Animal
    {
        $a = Animal::query()->where('tag', strtoupper($tag))->first();
        if (! $a) {
            throw ApiException::notFound('Haiwan tidak dijumpai.');
        }

        return $a;
    }
}
