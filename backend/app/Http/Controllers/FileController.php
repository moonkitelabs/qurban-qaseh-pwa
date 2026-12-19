<?php

namespace App\Http\Controllers;

use App\Models\Upload;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Applicant uploads before approval: served only through a signed link (30 days). */
class FileController extends Controller
{
    public function application(string $id): StreamedResponse
    {
        $u = Upload::query()->find($id);
        if (! $u || $u->visibility !== 'private' || ! Storage::disk($u->disk)->exists($u->path)) {
            abort(404);
        }

        return Storage::disk($u->disk)->response($u->path, $u->name, [
            'Content-Type' => $u->mime === 'image/svg+xml' ? 'image/svg+xml' : $u->mime, 'Cache-Control' => 'private, max-age=3600',
            'Content-Security-Policy' => "default-src 'none'; style-src 'unsafe-inline'", 'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
