<?php

namespace App\Jobs;

use App\Models\MediaItem;
use App\Support\Files;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Process;
use Throwable;

/** A 480 px JPEG thumbnail: a frame at 1 s for video (ffmpeg), a scaled copy for photos (GD). Best effort. */
class MakeThumbnail implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 300;

    public function __construct(public string $mediaId) {}

    public function handle(): void
    {
        $m = MediaItem::query()->find($this->mediaId);
        if (! $m || $m->thumbnail_path || ! in_array($m->type, ['video', 'photo'], true)) {
            return;
        }
        $disk = Storage::disk(Files::disk());
        if (! $disk->exists($m->path)) {
            return;
        }
        $src = tempnam(sys_get_temp_dir(), 'kk-src');
        $out = tempnam(sys_get_temp_dir(), 'kk-thumb').'.jpg';
        try {
            $in = $disk->readStream($m->path);
            $fh = fopen((string) $src, 'wb');
            if (! is_resource($in) || ! is_resource($fh)) {
                return;
            }
            stream_copy_to_stream($in, $fh);
            fclose($fh);
            if ($m->type === 'video') {
                $p = new Process(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '1', '-i', $src, '-frames:v', '1', '-vf', 'scale=480:-2', $out]);
                $p->setTimeout(120)->run();
                if (! $p->isSuccessful() || ! filesize($out)) {
                    return;
                }
            } else {
                $img = @imagecreatefromstring((string) file_get_contents((string) $src));
                if (! $img) {
                    return;
                }
                $scaled = imagescale($img, 480);
                if (! $scaled) {
                    return;
                }
                imagejpeg($scaled, $out, 80);
            }
            $thumb = preg_replace('/\.[a-z0-9]+$/', '', $m->path).'-thumb.jpg';
            $disk->put((string) $thumb, (string) file_get_contents($out));
            $m->update(['thumbnail_path' => $thumb]);
        } catch (Throwable $e) {
            Log::warning('thumbnail.failed', ['media' => $m->id, 'error' => $e->getMessage()]);
        } finally {
            @unlink((string) $src);
            @unlink($out);
        }
    }
}
