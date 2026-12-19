<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Upload;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * POST /uploads and POST /applications/uploads (§3.8). Staff uploads are public (CDN URL). Applicant uploads stay
 * private behind a signed link until the application is approved, then move to public (see publishApplicationFiles).
 */
class Uploads
{
    public const IMAGE = ['image/jpeg', 'image/png', 'image/webp'];

    public const AGENT_PURPOSES = ['agent_logo', 'agent_cover', 'agent_gallery'];

    public const PURPOSES = ['logo', 'profile', 'programme', 'proof', 'document', ...self::AGENT_PURPOSES];

    /** Disk for public files: Spaces in production, the `public` local disk otherwise. */
    public static function publicDisk(): string
    {
        return config('filesystems.default') === 'spaces' ? 'spaces' : 'public';
    }

    /** On Spaces public objects live under public/ (one bucket, private by default); the local public disk needs none. */
    private static function publicPrefix(): string
    {
        return self::publicDisk() === 'spaces' ? 'public/' : '';
    }

    public static function privateDisk(): string
    {
        return (string) config('filesystems.default');
    }

    public function store(UploadedFile $file, string $purpose, ?string $ownerType, ?string $ownerId, ?string $ip): array
    {
        $this->check($file, $purpose, 10 * 1024 * 1024, true);
        $disk = self::publicDisk();
        $path = $this->put($file, $disk, self::publicPrefix().$purpose, 'public');
        $url = $this->absolute(Storage::disk($disk)->url($path));

        return $this->record($file, $purpose, $disk, $path, $url, 'public', $ownerType, $ownerId, $ip);
    }

    /** Applicants: images only, 5 MB, private; the URL is a signed link valid for 30 days. */
    public function storeForApplicant(UploadedFile $file, string $purpose, ?string $ip): array
    {
        if (! in_array($purpose, self::AGENT_PURPOSES, true)) {
            throw ApiException::forbidden('Jenis muat naik tidak dibenarkan.');
        }
        $this->check($file, $purpose, 5 * 1024 * 1024, false);
        $disk = self::privateDisk();
        $path = $this->put($file, $disk, "private/applications/{$purpose}", 'private');
        $id = Upload::newPrefixedId();
        $url = URL::temporarySignedRoute('files.application', now()->addDays(30), ['id' => $id]);

        return $this->record($file, $purpose, $disk, $path, $url, 'private', null, null, $ip, $id);
    }

    /**
     * On approval: copy the applicant's files to public storage and swap their URLs in the page content.
     */
    public function publishApplicationFiles(array $content, string $agentId): array
    {
        $json = (string) json_encode($content);
        foreach (Upload::query()->where('visibility', 'private')->whereNull('owner_id')->whereIn('purpose', self::AGENT_PURPOSES)->get() as $u) {
            if (! str_contains($json, $u->id)) {
                continue;
            }
            $public = self::publicDisk();
            $newPath = self::publicPrefix().$u->purpose.'/'.basename($u->path);
            Storage::disk($public)->writeStream($newPath, Storage::disk($u->disk)->readStream($u->path), ['visibility' => 'public']);
            $newUrl = $this->absolute(Storage::disk($public)->url($newPath));
            $content = self::replaceUrls($content, $u->id, $newUrl);
            $u->update(['disk' => $public, 'path' => $newPath, 'url' => $newUrl, 'visibility' => 'public', 'owner_type' => 'agent', 'owner_id' => $agentId, 'referenced_at' => now()]);
        }

        return $content;
    }

    /** Replace every string that is a signed application link for upload $id. */
    private static function replaceUrls(array $content, string $id, string $url): array
    {
        array_walk_recursive($content, function (&$v) use ($id, $url) {
            if (is_string($v) && str_contains($v, "/files/applications/{$id}")) {
                $v = $url;
            }
        });

        return $content;
    }

    private function check(UploadedFile $file, string $purpose, int $max, bool $allowPdf): void
    {
        if (! $file->isValid()) {
            throw ApiException::validation(['file' => 'Muat naik gagal'], 'Muat naik gagal. Cuba lagi.');
        }
        $mime = (string) $file->getMimeType();
        $svg = $mime === 'image/svg+xml' || ($mime === 'text/plain' || $mime === 'text/xml') && strtolower($file->getClientOriginalExtension()) === 'svg';
        $pdf = $mime === 'application/pdf';
        if ($svg && ! in_array($purpose, ['logo', 'agent_logo'], true)) {
            throw ApiException::validation(['file' => 'Jenis fail tidak disokong'], 'SVG hanya untuk logo.');
        }
        if (! $svg && ! in_array($mime, self::IMAGE, true) && ! ($pdf && $allowPdf && $purpose === 'document')) {
            throw ApiException::validation(['file' => 'Jenis fail tidak disokong'], $purpose === 'document' ? 'Hanya imej (JPG, PNG, WebP) atau PDF.' : 'Hanya imej JPG, PNG atau WebP.');
        }
        if ($file->getSize() > $max) {
            throw ApiException::validation(['file' => 'Fail terlalu besar'], 'Fail mesti '.($max / 1024 / 1024).' MB atau kurang.');
        }
    }

    private function put(UploadedFile $file, string $disk, string $dir, string $visibility): string
    {
        $isSvg = strtolower($file->getClientOriginalExtension()) === 'svg' || $file->getMimeType() === 'image/svg+xml';
        $ext = $isSvg ? 'svg' : ($file->guessExtension() ?: 'bin');
        $path = $dir.'/'.strtolower((string) Str::ulid()).'.'.$ext;
        $body = $isSvg ? SvgSanitiser::clean((string) file_get_contents($file->getRealPath())) : (string) file_get_contents($file->getRealPath());
        if ($isSvg && $body === '') {
            throw ApiException::validation(['file' => 'SVG tidak sah'], 'Fail SVG tidak sah.');
        }
        Storage::disk($disk)->put($path, $body, ['visibility' => $visibility, 'ContentType' => $isSvg ? 'image/svg+xml' : $file->getMimeType()]);

        return $path;
    }

    private function record(UploadedFile $f, string $purpose, string $disk, string $path, string $url, string $vis, ?string $ownerType, ?string $ownerId, ?string $ip, ?string $id = null): array
    {
        Upload::query()->create([
            'id' => $id, 'disk' => $disk, 'path' => $path, 'url' => mb_substr($url, 0, 500), 'purpose' => $purpose, 'name' => mb_substr($f->getClientOriginalName(), 0, 255),
            'mime' => (string) $f->getMimeType(), 'size_bytes' => (int) $f->getSize(), 'visibility' => $vis, 'owner_type' => $ownerType, 'owner_id' => $ownerId, 'ip' => $ip,
        ]);

        return ['url' => $url, 'name' => $f->getClientOriginalName(), 'size_bytes' => (int) $f->getSize(), 'mime' => (string) $f->getMimeType()];
    }

    private function absolute(string $url): string
    {
        return preg_match('#^https?://#', $url) ? $url : url($url);
    }
}
