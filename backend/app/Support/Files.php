<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * URLs for stored files. Public objects get their CDN URL; private objects (videos, report photos,
 * documents) get a pre-signed URL valid for 15 minutes. Absolute URLs pass through.
 */
final class Files
{
    public static function disk(): string
    {
        return (string) config('filesystems.default');
    }

    public static function url(?string $path, bool $private = true): ?string
    {
        if ($path === null || $path === '') {
            return null;
        }
        if (preg_match('#^(https?:)?//|^/#', $path)) {
            return $path;
        }
        $disk = Storage::disk(self::disk());
        if ($private) {
            try {
                return $disk->temporaryUrl($path, now()->addMinutes(15));
            } catch (Throwable) {
                // The local disk has no signed URLs outside `serve` mode.
            }
        }

        return $disk->url($path);
    }

    public static function maskEmail(string $email): string
    {
        [$user, $domain] = array_pad(explode('@', $email, 2), 2, null);
        if ($domain === null || $user === '') {
            return $email;
        }

        return mb_substr($user, 0, 1).'***'.(mb_strlen($user) > 1 ? mb_substr($user, -1) : '').'@'.$domain;
    }
}
