<?php

namespace App\Support;

/** Small text helpers shared with the front end (frontend/src/lib/validators.ts, format.ts, ids.ts). */
final class Text
{
    private const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';

    public const PACKAGE_ORDER = ['bahagian_lembu', 'seekor_lembu', 'kambing'];

    public const PACKAGE_LABEL = ['bahagian_lembu' => '1/7 bahagian lembu', 'seekor_lembu' => 'Seekor lembu (7 bahagian)', 'kambing' => 'Seekor kambing'];

    public const PACKAGE_SHORT = ['bahagian_lembu' => 'Bahagian lembu', 'seekor_lembu' => 'Seekor lembu', 'kambing' => 'Kambing'];

    public static function token(int $len = 6): string
    {
        $s = '';
        for ($i = 0; $i < $len; $i++) {
            $s .= self::ALPHA[random_int(0, strlen(self::ALPHA) - 1)];
        }

        return $s;
    }

    public static function squish(string $s): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', $s));
    }

    /** "+6012-345 6789" → "0123456789" */
    public static function localPhone(string $raw): string
    {
        $d = (string) preg_replace('/\D/', '', $raw);

        return str_starts_with($d, '60') ? substr($d, 1) : $d;
    }

    public static function phoneValid(string $raw): bool
    {
        return (bool) preg_match('/^01\d{8,9}$/', self::localPhone($raw));
    }

    /** "012-3456789" → "+6012-3456789" */
    public static function intlPhone(string $raw): string
    {
        $local = self::localPhone($raw);
        if (! preg_match('/^01\d{8,9}$/', $local)) {
            return trim($raw);
        }

        return '+6'.substr($local, 0, 3).'-'.substr($local, 3);
    }

    /** "Siti Aminah binti Omar" → "Siti Aminah" (payer's first name only on public pages). */
    public static function firstName(string $full): string
    {
        $head = preg_split('/\s+(bin|binti|a\/l|a\/p)\s+/i', $full)[0] ?? $full;

        return implode(' ', array_slice(preg_split('/\s+/', trim($head)) ?: [], 0, 2));
    }

    public static function statusPath(string $ref, string $token): string
    {
        return "/s/{$ref}-{$token}";
    }

    public static function siteUrl(string $path): string
    {
        return config('korban.brand.site_url').$path;
    }

    public static function maskAccount(string $last4): string
    {
        return '·····'.$last4;
    }
}
