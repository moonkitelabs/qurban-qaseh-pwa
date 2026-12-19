<?php

use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\Commission;
use App\Models\ContentDocument;
use App\Models\User;
use Database\Seeders\DemoSeeder;
use Database\Seeders\ProductionSeeder;

beforeEach(function () {
    config(['korban.demo' => true]);
    $this->seed(DemoSeeder::class);
    $this->persona = fn (string $p) => ['Authorization' => 'Bearer '.$this->postJson('/api/demo/login', ['persona' => $p])->assertOk()->json('data.token')];
});

it('loads the front-end seed consistently', function () {
    $seed = json_decode((string) file_get_contents(database_path('seeders/demo/seed.json')), true);
    expect(Booking::query()->count())->toBe(count($seed['bookings']))
        ->and(Booking::query()->where('status', 'dibayar')->sum('amount_sen'))->toEqual(collect($seed['bookings'])->where('status', 'dibayar')->sum('amountSen'))
        ->and(Commission::query()->sum('amount_sen'))->toEqual(collect($seed['commissions'])->sum('amountSen'));
    // Every share on a cow is unique, as the allocator guarantees.
    $dupes = BookingParticipant::query()->whereNotNull('share_no')->selectRaw('animal_id, share_no, COUNT(*) c')->groupBy('animal_id', 'share_no')->having('c', '>', 1)->count();
    expect($dupes)->toBe(0);
});

it('serves every main screen from the demo data', function () {
    $b = Booking::query()->where('status', 'dibayar')->where('package_type', 'bahagian_lembu')->whereHas('participants', fn ($q) => $q->whereNotNull('animal_id'))->firstOrFail();
    $tag = BookingParticipant::query()->where('booking_ref', $b->ref)->firstOrFail()->animal?->tag;
    $siti = Booking::query()->where('payer_email', 'siti.aminah@gmail.com')->where('status', 'dibayar')->firstOrFail();

    $public = ['/api/programmes', '/api/programmes/chad-2027', '/api/settings/public', '/api/organisation/profile', '/api/agents/KGS01/page',
        '/api/referrals/KGS01', "/api/status/{$b->ref}-{$b->token}"];
    foreach ($public as $u) {
        $this->getJson($u)->assertOk();
    }
    $by = [
        'admin' => ['/api/admin/summary', '/api/admin/users', '/api/admin/transactions', '/api/admin/settings', '/api/admin/audit-logs', '/api/admin/agents',
            '/api/admin/agent-applications', '/api/admin/agent-pages', '/api/admin/agents/KGS01', '/api/admin/customers', '/api/admin/commission-settings'],
        'penganjur' => ['/api/penganjur/summary', '/api/penganjur/bookings', "/api/penganjur/bookings/{$b->ref}", '/api/penganjur/animals', "/api/penganjur/animals/{$tag}/allocation",
            "/api/penganjur/animals/{$tag}/lafaz", '/api/penganjur/payouts', '/api/penganjur/implementers', '/api/penganjur/reports', '/api/penganjur/customers',
            '/api/penganjur/programmes', '/api/penganjur/agents/performance', '/api/penganjur/organisation/profile', '/api/agen/closing-kit'],
        'agen-kgs01' => ['/api/agen/summary', '/api/agen/links', '/api/agen/transactions', '/api/agen/payouts', '/api/agen/profile', '/api/agen/page', '/api/agen/closing-kit'],
        'pelaksana-td' => ['/api/pelaksana/animals', "/api/pelaksana/animals/{$tag}", '/api/pelaksana/media', '/api/pelaksana/reports'],
        'pelanggan-siti' => ['/api/me/bookings', "/api/me/bookings/{$siti->ref}", '/api/me/saved-names'],
    ];
    foreach ($by as $persona => $urls) {
        $h = ($this->persona)($persona);
        foreach ($urls as $u) {
            $this->getJson($u, $h)->assertOk();
        }
    }
    $payout = $this->getJson('/api/agen/payouts', ($this->persona)('agen-kgs01'))->json('data.0.id');
    $this->getJson("/api/penganjur/payouts/{$payout}/statement", ($this->persona)('agen-kgs01'))->assertOk();

    // Ejen never see customer contact details, even in the seeded data.
    $agen = $this->getJson('/api/agen/transactions?per_page=100', ($this->persona)('agen-kgs01'))->getContent();
    expect($agen)->not->toContain('@')->not->toContain('+601');
    // Report photos from the prototype are labels and stay labels.
    expect($this->getJson('/api/penganjur/reports', ($this->persona)('penganjur'))->json('data.0.photos.0'))->not->toContain('http');
});

it('seeds production with one admin and private people only', function () {
    config(['korban.first_admin' => ['name' => null, 'email' => null]]);
    expect(fn () => $this->seed(ProductionSeeder::class))->toThrow(RuntimeException::class);

    ContentDocument::query()->delete();
    User::query()->delete();
    config(['korban.first_admin' => ['name' => 'Pentadbir', 'email' => 'Pentadbir@Example.com']]);
    $this->seed(ProductionSeeder::class);
    $this->seed(ProductionSeeder::class);
    expect(User::query()->where('role', 'admin')->pluck('email')->all())->toBe(['pentadbir@example.com']);
    $public = $this->getJson('/api/organisation/profile')->assertOk();
    expect($public->json('data.people'))->toBe([])->and(collect($public->json('data.representatives'))->pluck('name')->filter()->all())->toBe([]);
});
