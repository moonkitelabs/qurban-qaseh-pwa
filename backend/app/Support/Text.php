<?php

namespace App\Support;

use Illuminate\Support\Carbon;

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

    /** A MyKad number: 12 digits (dashes and spaces ignored) starting with a real date of birth, YYMMDD. */
    public static function myKadValid(string $raw): bool
    {
        $d = (string) preg_replace('/[\s-]/', '', $raw);
        if (! preg_match('/^\d{12}$/', $d)) {
            return false;
        }
        $yy = (int) substr($d, 0, 2);
        $mm = (int) substr($d, 2, 2);
        $dd = (int) substr($d, 4, 2);

        // Any year with yy % 4 == 0 counts as a leap year, as in the front end (1900 and 2100 are out of range).
        return $mm >= 1 && $mm <= 12 && $dd >= 1 && $dd <= [31, $yy % 4 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][$mm - 1];
    }

    /** Age in whole years from a valid MyKad's YYMMDD. A two-digit year after this year's means the 1900s. */
    public static function myKadAge(string $raw, ?\DateTimeInterface $today = null): int
    {
        $d = (string) preg_replace('/[\s-]/', '', $raw);
        $today = $today ?? now();
        $yy = (int) substr($d, 0, 2);
        $born = Carbon::create($yy <= (int) $today->format('y') ? 2000 + $yy : 1900 + $yy, (int) substr($d, 2, 2), (int) substr($d, 4, 2));

        return (int) $born->diffInYears($today);
    }

    /** "••••••-••-1234": the only form of a MyKad number the API returns. */
    public static function maskMyKad(string $raw): string
    {
        return '••••••-••-'.substr((string) preg_replace('/\D/', '', $raw), -4);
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
