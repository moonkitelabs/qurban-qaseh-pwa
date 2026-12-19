<?php

namespace Database\Seeders;

use App\Models\ContentDocument;
use App\Models\User;
use App\Services\StaffMailer;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Go-live data only: the organisation profile and closing kit as starting content, and the first Platform Admin
 * (FIRST_ADMIN_EMAIL, FIRST_ADMIN_NAME), who gets a set-password link. Settings use config('korban.settings_defaults')
 * until an admin saves them. Programmes, implementers and staff are created in the app. Safe to run again.
 */
class ProductionSeeder extends Seeder
{
    public function run(): void
    {
        $email = mb_strtolower(trim((string) config('korban.first_admin.email')));
        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException('Set FIRST_ADMIN_EMAIL (and FIRST_ADMIN_NAME) before seeding production.');
        }

        $seed = json_decode((string) file_get_contents(__DIR__.'/demo/seed.json'), true);
        foreach (['organisation_profile' => 'profile', 'closing_kit' => 'closingKit'] as $key => $src) {
            if (ContentDocument::query()->where('key', $key)->exists()) {
                continue;
            }
            $doc = DemoSeeder::snake($seed[$src]);
            if ($key === 'organisation_profile') {
                // Names and photos of real people stay off the public page until their consent is confirmed.
                $doc['people'] = array_map(fn ($p) => [...$p, 'public' => false], $doc['people']);
                $doc['representatives'] = array_map(fn ($r) => [...$r, 'show_name' => false], $doc['representatives']);
            }
            $doc['updated_at'] = now()->toIso8601String();
            ContentDocument::query()->create(['key' => $key, 'document' => $doc]);
        }

        $admin = User::query()->firstOrCreate(['email' => $email], [
            'name' => (string) config('korban.first_admin.name'), 'role' => 'admin', 'password' => Hash::make(Str::random(40)), 'is_active' => true,
        ]);
        if ($admin->wasRecentlyCreated) {
            $url = app(StaffMailer::class)->setPasswordUrl($admin);
            $this->command?->info("Admin {$email} created. Set the password within 60 minutes: {$url}");
            $this->command?->warn('Then enrol two-step sign-in: php artisan user:totp '.$email);
        }
    }
}
