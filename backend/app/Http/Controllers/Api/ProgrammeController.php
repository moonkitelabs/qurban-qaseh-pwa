<?php

namespace App\Http\Controllers\Api;

use App\Actions\Programmes\SaveProgramme;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Http\Requests\ProgrammeRequest;
use App\Models\Programme;
use App\Presenters\ProgrammePresenter;
use App\Services\AuditLogger;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProgrammeController extends Controller
{
    /** GET /programmes: open programmes only. */
    public function index(): JsonResponse
    {
        $list = Programme::query()->with('packages')->where('status', 'dibuka')->orderBy('created_at')->get();

        return ApiResponse::ok($list->map(fn (Programme $p) => ProgrammePresenter::card($p))->all());
    }

    /** GET /programmes/{slug}: closed and finished still resolve; drafts do not. */
    public function show(string $slug): JsonResponse
    {
        $p = Programme::query()->with('packages')->where('slug', $slug)->where('status', '!=', 'draf')->first();
        if (! $p) {
            throw ApiException::notFound('Program tidak dijumpai.');
        }

        return ApiResponse::ok(ProgrammePresenter::card($p));
    }

    /** GET /penganjur/programmes */
    public function all(): JsonResponse
    {
        $list = Programme::query()->with('packages')->orderByDesc('created_at')->get();

        return ApiResponse::ok($list->map(fn (Programme $p) => ProgrammePresenter::card($p))->all());
    }

    /** GET /penganjur/programmes/{id} */
    public function find(string $id): JsonResponse
    {
        return ApiResponse::ok(ProgrammePresenter::programme($this->programme($id)));
    }

    /** POST /penganjur/programmes */
    public function store(ProgrammeRequest $request, SaveProgramme $save): JsonResponse
    {
        return ApiResponse::created(ProgrammePresenter::programme($save->handle(null, $request->validated())));
    }

    /** PUT /penganjur/programmes/{id} */
    public function update(ProgrammeRequest $request, string $id, SaveProgramme $save): JsonResponse
    {
        $this->programme($id);

        return ApiResponse::ok(ProgrammePresenter::programme($save->handle($id, $request->validated())));
    }

    /** POST /penganjur/programmes/{id}/publish · /close · /status */
    public function setStatus(Request $request, string $id, AuditLogger $audit): JsonResponse
    {
        $status = match (true) {
            $request->is('*/publish') => 'dibuka',
            $request->is('*/close') => 'ditutup',
            default => (string) $request->validate(['status' => ['required', 'in:draf,dibuka,ditutup,selesai']])['status'],
        };
        $p = $this->programme($id);
        $before = $p->status;
        $p->update(['status' => $status]);
        $verb = $status === 'dibuka' ? 'Terbitkan' : ($status === 'ditutup' ? 'Tutup' : 'Kemas kini');
        $audit->record("{$verb} program {$p->title}", "Status: {$before} → {$status}", $p);

        return ApiResponse::ok(ProgrammePresenter::programme($p));
    }

    private function programme(string $id): Programme
    {
        $p = Programme::query()->with('packages')->find($id);
        if (! $p) {
            throw ApiException::notFound('Program tidak dijumpai.');
        }

        return $p;
    }
}
