<?php

use App\Http\Controllers\Api\ContentController;
use App\Mail\OtpMail;
use App\Mail\StaffMail;
use App\Models\Agent;
use App\Models\AgentPage;
use App\Models\User;
use App\Services\SvgSanitiser;
use App\Support\Contrast;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Mail::fake();
    $this->admin = ['Authorization' => 'Bearer '.tokenFor('admin', ['email' => 'admin@example.com'])];
});

it('summarises, lists transactions with totals, and searches the audit log', function () {
    makeProgramme();
    makeAgent();
    bookAndPay($this, ['referral_code' => 'KGS01']);
    $this->postJson('/api/bookings', bookingInput());

    $this->getJson('/api/admin/summary', $this->admin)->assertOk()->assertJsonPath('data.collected_sen', 152000)->assertJsonPath('data.bookings', 2)
        ->assertJsonPath('data.agent_share_pct', 100)->assertJsonCount(4, 'data.by_month')->assertJsonPath('data.health.0.name', 'Gerbang bayaran');
    $this->getJson('/api/admin/transactions', $this->admin)->assertOk()->assertJsonPath('meta.total', 2)
        ->assertJsonPath('totals', ['paid_sen' => 152000, 'count' => 1])->assertJsonPath('data.0.customer_email', 'siti@example.com');
    $this->getJson('/api/admin/transactions?status=berjaya&search=siti', $this->admin)->assertJsonPath('meta.total', 1);
    expect($this->get('/api/admin/transactions?format=csv', $this->admin)->streamedContent())->toContain('Rujukan gerbang');

    $this->putJson('/api/admin/commission-settings', ['default_rate' => 6], $this->admin)->assertOk()->assertJsonPath('data.default_rate', 6);
    $this->getJson('/api/admin/audit-logs?search=kadar', $this->admin)->assertOk()->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.action', 'Tukar kadar komisen 5% → 6%');
    $this->getJson('/api/admin/commission-settings', ['Authorization' => 'Bearer '.tokenFor('penganjur')])->assertOk()->assertJsonPath('data.special_rates', []);
});

it('invites, deactivates and resets users', function () {
    $agent = makeAgent();
    $this->postJson('/api/admin/users', ['name' => 'Ejen Baru', 'email' => 'Baru@KGS.my', 'role' => 'agen', 'linked_id' => 'NOPE'], $this->admin)->assertStatus(422);
    $id = $this->postJson('/api/admin/users', ['name' => 'Ejen Baru', 'email' => 'Baru@KGS.my', 'role' => 'agen', 'linked_id' => 'kgs01'], $this->admin)
        ->assertCreated()->assertJsonPath('data.linked_id', 'KGS01')->json('data.id');
    Mail::assertQueued(StaffMail::class, fn ($m) => $m->template === 'jemputan');
    $this->postJson('/api/admin/users', ['name' => 'X', 'email' => 'baru@kgs.my', 'role' => 'penganjur'], $this->admin)->assertStatus(422);

    $u = User::query()->findOrFail($id);
    $token = $u->createToken('t', ['agen'])->plainTextToken;
    $this->getJson('/api/agen/profile', ['Authorization' => "Bearer {$token}"])->assertOk();
    $this->postJson("/api/admin/users/{$id}/deactivate", [], $this->admin)->assertOk()->assertJsonPath('data.active', false);
    $this->getJson('/api/agen/profile', ['Authorization' => "Bearer {$token}"])->assertStatus(401);
    $this->postJson("/api/admin/users/{$id}/activate", [], $this->admin)->assertOk()->assertJsonPath('data.active', true);
    $this->postJson("/api/admin/users/{$id}/reset", [], $this->admin)->assertOk()->assertJsonPath('data.sent_to', 'baru@kgs.my');
    $self = User::query()->where('email', 'admin@example.com')->value('id');
    $this->postJson("/api/admin/users/{$self}/deactivate", [], $this->admin)->assertStatus(409);
    $this->getJson('/api/admin/users', $this->admin)->assertOk()->assertJsonCount(2, 'data');
    expect($agent->id)->toBeString();
});

it('asks for an emailed code before saving payment settings', function () {
    $body = ['values' => ['link_validity_hours' => 24, 'fpx_enabled' => true, 'duitnow_enabled' => false]];
    $this->putJson('/api/admin/settings/payment', $body, $this->admin)->assertStatus(403)->assertJsonPath('error.code', 'CONFIRMATION_REQUIRED');
    Mail::assertQueued(OtpMail::class, fn ($m) => $m->purpose === 'admin_confirm');
    $this->putJson('/api/admin/settings/payment', [...$body, 'confirm_code' => '000000'], $this->admin)->assertStatus(403)
        ->assertJsonPath('error.message', 'Kod pengesahan tidak betul.');
    $this->putJson('/api/admin/settings/payment', [...$body, 'confirm_code' => '123456'], $this->admin)->assertOk()
        ->assertJsonPath('data.payment.link_validity_hours', 24)->assertJsonPath('data.payment.recipient_name', 'Cahaya Care Global');
    $this->getJson('/api/settings/public')->assertJsonPath('data.duitnow_enabled', false);
    $this->putJson('/api/admin/settings/contact', ['values' => ['whatsapp_number' => '60123456789']], $this->admin)->assertOk();
    $this->putJson('/api/admin/settings/nope', ['values' => []], $this->admin)->assertStatus(404);
});

it('refuses brand colours below 4.5:1, like the front end', function () {
    $this->putJson('/api/admin/settings/branding', ['values' => ['preset' => 'custom', 'colors' => ['primary' => '#4CAF50', 'accent' => '#C9A24A', 'secondary' => '#5B2378']]], $this->admin)
        ->assertStatus(422)->assertJsonPath('error.fields.primary', 'Teks putih atas warna ini hanya 2.8:1 (minimum 4.5:1). Pilih warna lebih gelap.');
    foreach (json_decode((string) file_get_contents(__DIR__.'/../Fixtures/brand-contrast.json'), true) as $c) {
        expect(Contrast::problems($c['colors']))->toEqual($c['problems']);
    }
});

it('stores public uploads, limits ejen purposes, and sanitises SVG logos', function () {
    Storage::fake('public');
    $pg = ['Authorization' => 'Bearer '.tokenFor('penganjur')];
    $this->post('/api/uploads', ['file' => UploadedFile::fake()->image('kulit.jpg', 800, 600), 'purpose' => 'programme'], $pg)->assertCreated()
        ->assertJsonPath('data.mime', 'image/jpeg')->assertJsonPath('data.name', 'kulit.jpg');
    $this->post('/api/uploads', ['file' => UploadedFile::fake()->create('a.pdf', 100, 'application/pdf'), 'purpose' => 'programme'], $pg)->assertStatus(422);
    $this->post('/api/uploads', ['file' => UploadedFile::fake()->create('a.pdf', 100, 'application/pdf'), 'purpose' => 'document'], $pg)->assertCreated();
    $this->post('/api/uploads', ['file' => UploadedFile::fake()->image('b.png')->size(11 * 1024), 'purpose' => 'proof'], $pg)->assertStatus(422)
        ->assertJsonPath('error.message', 'Fail mesti 10 MB atau kurang.');

    $agen = ['Authorization' => 'Bearer '.agentToken(makeAgent())];
    $this->post('/api/uploads', ['file' => UploadedFile::fake()->image('l.png'), 'purpose' => 'logo'], $agen)->assertStatus(403);
    $this->post('/api/uploads', ['file' => UploadedFile::fake()->image('l.png'), 'purpose' => 'agent_logo'], $agen)->assertCreated();

    $evil = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><a href="javascript:x"><rect width="10" height="10" fill="url(http://evil/x)"/></a><circle r="4"/><foreignObject/></svg>';
    $clean = SvgSanitiser::clean($evil);
    expect($clean)->toContain('<circle')->not->toContain('script')->not->toContain('onload')->not->toContain('javascript')->not->toContain('evil')
        ->not->toContain('foreignObject')->and(SvgSanitiser::clean('<!DOCTYPE svg [<!ENTITY x "y">]><svg/>'))->toBe('');
});

it('keeps applicant uploads private until approval, then publishes them in the page', function () {
    Storage::fake('local');
    Storage::fake('public');
    makeProgramme();
    $this->post('/api/applications/uploads', ['file' => UploadedFile::fake()->image('l.png'), 'purpose' => 'logo'])->assertStatus(403);
    $url = $this->post('/api/applications/uploads', ['file' => UploadedFile::fake()->image('logo.png'), 'purpose' => 'agent_logo'])->assertCreated()->json('data.url');
    expect($url)->toContain('/files/applications/upl_')->toContain('signature=');
    $this->get(parse_url($url, PHP_URL_PATH).'?'.parse_url($url, PHP_URL_QUERY))->assertOk();
    $this->get(parse_url($url, PHP_URL_PATH))->assertStatus(403);

    $app = [
        'org_type' => 'ngo', 'org_name' => 'NGO Ihsan', 'registration_no' => 'PPM-1', 'state' => 'Johor', 'est_members' => 50, 'suggested_code' => 'IHS01',
        'contact' => ['name' => 'Aisyah', 'position' => 'Pengerusi', 'phone' => '0123456789', 'email' => 'aisyah@ihsan.my'],
        'bank_name' => 'Maybank', 'bank_account' => '123456789012', 'bank_account_holder' => 'NGO Ihsan', 'documents' => [['type' => 'registration_cert', 'file_name' => 'x.pdf'], ['type' => 'ic_copy', 'file_name' => 'mykad.pdf']],
        'terms_accepted' => true, 'page' => pageContent(['logo_url' => $url]),
    ];
    $id = $this->postJson('/api/agent-applications', $app)->assertCreated()->json('data.id');
    $this->postJson("/api/admin/agent-applications/{$id}/approve", ['code' => 'IHS01', 'special_rate' => null], $this->admin)->assertOk();
    $logo = AgentPage::query()->where('agent_id', $id)->value('published')['logo_url'];
    expect($logo)->not->toContain('signature')->toContain('/storage/agent_logo/')
        ->and(Agent::query()->findOrFail($id)->status)->toBe('aktif');
});

it('serves the organisation profile publicly without private items, and saves the kit', function () {
    $pg = ['Authorization' => 'Bearer '.tokenFor('penganjur')];
    $profile = [...ContentController::EMPTY_PROFILE, 'name' => 'Cahaya Care Global', 'intro' => 'NGO',
        'people' => [['id' => 'p1', 'name' => 'Ustaz A', 'role' => 'Penasihat', 'public' => true], ['id' => 'p2', 'name' => 'Rahsia', 'role' => 'X', 'public' => false]],
        'representatives' => [['id' => 'r1', 'country' => 'Chad', 'name' => 'Wakil', 'photo_url' => 'x', 'show_name' => false]],
        'collaborations' => [['id' => 'c1', 'partner' => 'A', 'animals' => 10, 'public' => false], ['id' => 'c2', 'partner' => 'B', 'animals' => 5, 'public' => true]]];
    $this->putJson('/api/penganjur/organisation/profile', [...$profile, 'name' => ''], $pg)->assertStatus(422)->assertJsonPath('error.fields.name', 'Wajib diisi');
    $this->putJson('/api/penganjur/organisation/profile', $profile, $pg)->assertOk();
    $pub = $this->getJson('/api/organisation/profile')->assertOk()->assertJsonCount(1, 'data.people')->assertJsonPath('data.representatives.0.name', '')
        ->assertJsonPath('data.collaboration_totals', ['partners' => 2, 'animals' => 15]);
    expect($pub->getContent())->not->toContain('Rahsia');
    $this->getJson('/api/penganjur/organisation/profile', $pg)->assertJsonCount(2, 'data.people');

    $this->putJson('/api/penganjur/closing-kit', ['intro' => 'x', 'objections' => [['id' => 'o1', 'objection' => '', 'answer' => '']]], $pg)->assertStatus(422);
    $this->putJson('/api/penganjur/closing-kit', ['intro' => 'Kit', 'objections' => [['id' => 'o1', 'objection' => 'Mahal', 'quote' => '', 'answer' => 'Harga sama']]], $pg)->assertOk();
    $this->getJson('/api/agen/closing-kit', ['Authorization' => 'Bearer '.agentToken(makeAgent())])->assertOk()->assertJsonPath('data.intro', 'Kit');
});

it('warns the admins when the latest database backup is old', function () {
    tokenFor('admin', ['email' => 'pentadbir@example.com']);
    Http::fake(['api.digitalocean.com/*' => Http::sequence()
        ->push(['backups' => [['created_at' => now()->subDays(3)->toIso8601String()]]])
        ->push(['backups' => [['created_at' => now()->subHours(5)->toIso8601String()]]])]);
    config(['services.digitalocean' => ['token' => 't', 'database_id' => 'db']]);
    $this->artisan('backup:check')->assertFailed();
    $this->artisan('backup:check')->assertSuccessful();
    $this->artisan('otp:purge')->assertSuccessful();
    $this->artisan('payouts:generate')->assertSuccessful();
});
