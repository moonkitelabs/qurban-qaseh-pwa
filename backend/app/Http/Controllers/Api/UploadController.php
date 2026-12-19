<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Services\Uploads;
use App\Support\Actor;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;

/** POST /uploads (staff, ejen for agent_* purposes) and POST /applications/uploads (applicants). */
class UploadController extends Controller
{
    public function __construct(private Uploads $uploads) {}

    public function store(Request $request): JsonResponse
    {
        [$file, $purpose] = $this->input($request);
        $u = Actor::user();
        if ($u->role === 'agen' && ! in_array($purpose, Uploads::AGENT_PURPOSES, true)) {
            throw ApiException::forbidden('Jenis muat naik tidak dibenarkan.');
        }
        $owner = $u->role === 'agen' ? ['agent', $u->agent_id] : ['user', $u->id];

        return ApiResponse::created($this->uploads->store($file, $purpose, $owner[0], $owner[1], $request->ip()));
    }

    public function application(Request $request): JsonResponse
    {
        [$file, $purpose] = $this->input($request);

        return ApiResponse::created($this->uploads->storeForApplicant($file, $purpose, $request->ip()));
    }

    /** @return array{0: UploadedFile, 1: string} */
    private function input(Request $request): array
    {
        $file = $request->file('file');
        $purpose = (string) $request->input('purpose');
        if (! $file instanceof UploadedFile) {
            throw ApiException::validation(['file' => 'Pilih fail'], 'Pilih fail untuk dimuat naik.');
        }
        if (! in_array($purpose, Uploads::PURPOSES, true)) {
            throw ApiException::validation(['purpose' => 'Tujuan tidak sah']);
        }

        return [$file, $purpose];
    }
}
