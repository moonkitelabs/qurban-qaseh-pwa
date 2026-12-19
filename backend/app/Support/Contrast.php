<?php

namespace App\Support;

/** WCAG contrast checks for the brand colours; port of frontend/src/lib/color.ts themeProblems(). */
final class Contrast
{
    public const INK = '#1C2B22';

    public const WHITE = '#FFFFFF';

    public static function ratio(string $a, string $b): float
    {
        $l = [self::luminance($a), self::luminance($b)];
        rsort($l);

        return ($l[0] + 0.05) / ($l[1] + 0.05);
    }

    /** @return array<string, string> colour key => problem */
    public static function problems(array $colors): array
    {
        $out = [];
        foreach (['primary', 'accent', 'secondary'] as $k) {
            if (! is_string($colors[$k] ?? null) || ! preg_match('/^#[0-9a-f]{6}$/i', $colors[$k])) {
                $out[$k] = 'Format #RRGGBB';
            }
        }
        $fmt = fn (float $r) => number_format($r, 1);
        if (! isset($out['primary']) && ($r = self::ratio(self::WHITE, $colors['primary'])) < 4.5) {
            $out['primary'] = "Teks putih atas warna ini hanya {$fmt($r)}:1 (minimum 4.5:1). Pilih warna lebih gelap.";
        }
        if (! isset($out['accent']) && ($r = self::ratio(self::INK, $colors['accent'])) < 4.5) {
            $out['accent'] = "Teks gelap atas warna ini hanya {$fmt($r)}:1 (minimum 4.5:1). Pilih warna lebih cerah.";
        }
        if (! isset($out['secondary']) && ($r = self::ratio(self::WHITE, $colors['secondary'])) < 4.5) {
            $out['secondary'] = "Teks putih atas warna ini hanya {$fmt($r)}:1 (minimum 4.5:1). Pilih warna lebih gelap.";
        }

        return $out;
    }

    private static function luminance(string $hex): float
    {
        $n = hexdec(substr($hex, 1));
        $c = array_map(function ($v) {
            $v /= 255;

            return $v <= 0.03928 ? $v / 12.92 : (($v + 0.055) / 1.055) ** 2.4;
        }, [($n >> 16) & 255, ($n >> 8) & 255, $n & 255]);

        return 0.2126 * $c[0] + 0.7152 * $c[1] + 0.0722 * $c[2];
    }
}
