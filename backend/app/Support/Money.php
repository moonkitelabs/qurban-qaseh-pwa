<?php

namespace App\Support;

/** Money is integer sen everywhere; rates are percent numbers (docs/api-contract.md §1). */
final class Money
{
    /** 76000 → "760.00" (CSV money columns). */
    public static function rm(int $sen): string
    {
        return number_format($sen / 100, 2, '.', '');
    }

    /** Commission on a base amount at a percent rate, rounded to the nearest sen. */
    public static function percentOf(int $baseSen, float $ratePercent): int
    {
        return (int) round($baseSen * $ratePercent / 100);
    }

    public static function percentToBp(float $percent): int
    {
        return (int) round($percent * 100);
    }

    public static function bpToPercent(int $bp): float|int
    {
        return $bp % 100 === 0 ? intdiv($bp, 100) : $bp / 100;
    }
}
