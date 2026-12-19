<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/** `php artisan migrate --seed`: go-live data in production, the demo data everywhere else. */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(app()->environment('production') ? ProductionSeeder::class : DemoSeeder::class);
    }
}
