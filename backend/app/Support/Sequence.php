<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/** Gap-free counters (booking refs per year, payout ids per year), safe under concurrency. */
final class Sequence
{
    public static function next(string $name): int
    {
        return DB::transaction(function () use ($name) {
            DB::table('sequences')->insertOrIgnore(['name' => $name, 'value' => 0]);
            $value = (int) DB::table('sequences')->where('name', $name)->lockForUpdate()->value('value') + 1;
            DB::table('sequences')->where('name', $name)->update(['value' => $value]);

            return $value;
        });
    }

    /** Move a counter forward to at least $value (the seeder uses this). */
    public static function atLeast(string $name, int $value): void
    {
        DB::table('sequences')->insertOrIgnore(['name' => $name, 'value' => 0]);
        DB::table('sequences')->where('name', $name)->where('value', '<', $value)->update(['value' => $value]);
    }
}
