<?php

namespace App\Http\Controllers;

use App\Actions\Field\FieldMedia;
use App\Models\MediaItem;
use App\Support\Files;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;

/** Stand-in for a Spaces pre-signed PUT on a local disk (development and tests). The signed URL is the key. */
class LocalUploadController extends Controller
{
    public function __invoke(Request $request, string $id): Response
    {
        $m = MediaItem::query()->find($id);
        if (! $m || $m->state === 'dimuat_naik') {
            abort(404);
        }
        $body = $request->getContent(true);
        $size = (int) $request->header('Content-Length', '0');
        if ($size > (FieldMedia::MAX[$m->type] ?? 0)) {
            abort(413);
        }
        Storage::disk(Files::disk())->writeStream($m->path, $body);

        return response('', 200);
    }
}
