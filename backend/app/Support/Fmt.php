<?php

namespace App\Support;

use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

/** Malay formatting for emails and PDFs, matching frontend/src/lib/format.ts. */
final class Fmt
{
    private const MONTHS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

    private const MONTHS_LONG = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];

    /** 76000 → "RM 760.00" */
    public static function money(int $sen): string
    {
        return ($sen < 0 ? '-' : '').'RM '.number_format(abs($sen) / 100, 2);
    }

    public static function date(CarbonInterface|string|null $v): string
    {
        if ($v === null) {
            return '';
        }
        $c = $v instanceof CarbonInterface ? $v : Carbon::parse($v);

        return $c->day.' '.self::MONTHS[$c->month - 1].' '.$c->year;
    }

    public static function dateLong(CarbonInterface|string|null $v): string
    {
        if ($v === null) {
            return '';
        }
        $c = $v instanceof CarbonInterface ? $v : Carbon::parse($v);

        return $c->day.' '.self::MONTHS_LONG[$c->month - 1].' '.$c->year;
    }

    /** "16–19 Mei 2027", or "30 Mei 2027 – 2 Jun 2027" */
    public static function range(CarbonInterface|string|null $a, CarbonInterface|string|null $b): string
    {
        if ($a === null || $b === null) {
            return self::date($a ?? $b);
        }
        $x = $a instanceof CarbonInterface ? $a : Carbon::parse($a);
        $y = $b instanceof CarbonInterface ? $b : Carbon::parse($b);
        if ($x->month === $y->month && $x->year === $y->year) {
            return $x->day.'–'.self::date($y);
        }

        return self::date($x).' – '.self::date($y);
    }

    /** "2 dan 3", "1, 2 dan 5" */
    public static function list(array $items): string
    {
        $items = array_values($items);
        if (count($items) <= 1) {
            return (string) ($items[0] ?? '');
        }

        return implode(', ', array_slice($items, 0, -1)).' dan '.end($items);
    }
}
