<?php

namespace App\Actions\Field;

use App\Exceptions\ApiException;
use App\Jobs\MakeThumbnail;
use App\Models\Animal;
use App\Models\Implementer;
use App\Models\MediaItem;
use App\Services\AuditLogger;
use App\Support\Actor;
use App\Support\Files;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

/**
 * Field media (§3.10): a pre-signed PUT straight to Spaces, then `complete`. On a disk without pre-signed
 * uploads (local development) the URL is a signed route on the API host (routes/web.php). Private under media/.
 */
class FieldMedia
{
    public const MAX = ['video' => 500 * 1024 * 1024, 'photo' => 15 * 1024 * 1024];

    public const MIMES = ['video' => ['video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp'], 'photo' => ['image/jpeg', 'image/png', 'image/webp', 'image/heic']];

    public function __construct(private AuditLogger $audit) {}

    /** @return array{upload_url: string, media_id: string} */
    public function requestUrl(array $in): array
    {
        $type = (string) $in['type'];
        if ((int) $in['size_bytes'] > self::MAX[$type]) {
            throw ApiException::validation(['size_bytes' => 'Too large'], $type === 'video' ? 'Video must be 500 MB or less.' : 'Photo must be 15 MB or less.');
        }
        if (! in_array($in['mime'], self::MIMES[$type], true)) {
            throw ApiException::validation(['mime' => 'Unsupported file type'], 'Unsupported file type.');
        }
        $a = $this->myAnimal((string) $in['animal_tag']);
        $a->loadMissing('programme');
        $ext = ['video/mp4' => 'mp4', 'video/quicktime' => 'mov', 'video/webm' => 'webm', 'video/3gpp' => '3gp', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/heic' => 'heic'][$in['mime']];
        $id = MediaItem::newPrefixedId();
        $path = "private/media/{$a->programme->slug}/{$a->tag}/{$id}.{$ext}";
        MediaItem::query()->create([
            'id' => $id, 'animal_id' => $a->id, 'type' => $type, 'label' => mb_substr((string) $in['label'], 0, 160), 'path' => $path,
            'mime' => $in['mime'], 'size_bytes' => (int) $in['size_bytes'], 'state' => 'memuat_naik', 'uploaded_by' => Actor::name(),
            'uploaded_by_user_id' => Actor::user()->id, 'captured_at' => $in['captured_at'] ?? null,
        ]);

        return ['upload_url' => $this->uploadUrl($path, (string) $in['mime'], $id), 'media_id' => $id];
    }

    public function complete(string $id): MediaItem
    {
        $m = $this->myMedia($id);
        if ($m->state !== 'dimuat_naik') {
            $disk = Storage::disk(Files::disk());
            if (! config('korban.demo') && ! $disk->exists($m->path)) {
                throw ApiException::conflict('The file has not arrived yet. Try again.');
            }
            $m->update(['state' => 'dimuat_naik']);
            $this->audit->record('Muat naik '.($m->type === 'video' ? 'video' : 'foto').' '.$m->animal->tag, $m->label, $m);
            MakeThumbnail::dispatch($m->id);
            Implementer::query()->whereKey(Actor::implementerId())->update(['last_active_at' => now()]);
        }

        return $m;
    }

    public function myAnimal(string $tag): Animal
    {
        $a = Animal::query()->where('tag', strtoupper($tag))->where('implementer_id', Actor::implementerId())->first();
        if (! $a) {
            throw ApiException::notFound('Animal not found.');
        }

        return $a;
    }

    public function myMedia(string $id): MediaItem
    {
        $m = MediaItem::query()->with('animal')->find($id);
        if (! $m || $m->animal->implementer_id !== Actor::implementerId()) {
            throw ApiException::notFound('Upload not found.');
        }

        return $m;
    }

    private function uploadUrl(string $path, string $mime, string $id): string
    {
        $name = Files::disk();
        if (config("filesystems.disks.{$name}.driver") === 's3') {
            /** @var array{url: string} $r */
            $r = Storage::disk($name)->temporaryUploadUrl($path, now()->addHour(), ['ContentType' => $mime]);

            return $r['url'];
        }

        return URL::temporarySignedRoute('media.upload', now()->addHour(), ['id' => $id]);
    }
}
