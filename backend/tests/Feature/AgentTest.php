<?php

use App\Mail\StaffMail;
use App\Models\Agent;
use App\Models\AgentBankChangeRequest;
use App\Models\AgentDocument;
use App\Models\AgentPage;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\ReferralLink;
use App\Models\User;
use App\Services\AgentStats;
use App\Support\AgentPageRules;
use App\Support\Text;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Mail::fake();
});

function application(array $over = []): array
{
    return [
        'org_type' => 'koperasi', 'org_name' => 'Koperasi Guru Selangor', 'registration_no' => 'SKM-1234', 'state' => 'Selangor',
        'est_members' => 18500, 'suggested_code' => 'kgs09',
        'contact' => ['name' => 'Rosmah binti Ali', 'position' => 'Pengurus Besar', 'phone' => '012-3456789', 'email' => 'Rosmah@Koperasi.my'],
        'bank_name' => 'Bank Rakyat', 'bank_account' => '2201-2345-6789', 'bank_account_holder' => 'Koperasi Guru Selangor Berhad',
        'documents' => [['type' => 'registration_cert', 'file_name' => 'sijil.pdf'], ['type' => 'ic_copy', 'file_name' => 'mykad-pengurus.pdf']], 'terms_accepted' => true,
        'page' => pageContent(), ...$over,
    ];
}

it('validates an application, including the page fields', function () {
    $this->postJson('/api/agent-applications', application([
        'suggested_code' => 'X', 'documents' => [], 'terms_accepted' => false, 'page' => pageContent(['logo_url' => null, 'tagline' => '']),
    ]))->assertStatus(422)->assertJsonPath('error.message', 'Sila semak maklumat permohonan.')
        ->assertJsonPath('error.fields.suggested_code', '4–8 huruf dan nombor')
        ->assertJsonPath('error.fields.documents', 'Sijil pendaftaran organisasi dan salinan MyKad orang yang bertanggungjawab wajib dimuat naik')
        ->assertJsonPath('error.fields.terms_accepted', 'Sila bersetuju dengan terma ejen')
        ->assertJsonPath('error.fields.logo_url', 'Muat naik logo atau foto profil')
        ->assertJsonPath('error.fields.tagline', 'Wajib diisi');
});

it('stores an application with its page for review and refuses a taken code', function () {
    $res = $this->postJson('/api/agent-applications', application())->assertCreated()->assertJsonPath('data.code', 'KGS09');
    $a = Agent::query()->findOrFail($res->json('data.id'));
    expect($a->status)->toBe('menunggu')->and($a->bank_account)->toBe('220123456789')->and($a->bank_account_last4)->toBe('6789')
        ->and($a->contact_email)->toBe('rosmah@koperasi.my')
        ->and($a->page->status)->toBe('menunggu_semakan')->and($a->page->draft['tagline'])->toBe('Koperasi warga pendidik Selangor');
    Mail::assertQueued(StaffMail::class, fn ($m) => $m->template === 'permohonan_diterima');

    $this->postJson('/api/agent-applications', application())->assertStatus(422)->assertJsonPath('error.fields.suggested_code', 'Kod telah digunakan');
});

function personApplication(array $over = []): array
{
    return application([
        'org_type' => 'individu', 'org_name' => 'Nurul Huda binti Abdullah', 'registration_no' => '880415-02-6342', 'suggested_code' => 'NHA08',
        'contact' => ['phone' => '019-4471208', 'email' => 'nurulhuda@example.com'],
        'bank_name' => 'Bank Islam', 'bank_account' => '1203 0221 8814', 'bank_account_holder' => 'Nurul Huda binti Abdullah',
        'documents' => [['type' => 'ic_copy', 'file_name' => 'mykad.pdf'], ['type' => 'selfie_ic', 'file_name' => 'foto.jpg'], ['type' => 'bank_statement', 'file_name' => 'penyata.pdf']],
        ...$over,
    ]);
}

it('accepts an individual: MyKad kept encrypted and only ever returned masked', function () {
    $id = $this->postJson('/api/agent-applications', personApplication())->assertCreated()->json('data.id');
    $a = Agent::query()->findOrFail($id);
    expect($a->org_type)->toBe('individu')->and($a->registration_no)->toBe('••••••-••-6342')->and($a->id_number)->toBe('880415026342')
        ->and($a->contact_name)->toBe('Nurul Huda binti Abdullah')->and($a->contact_position)->toBe('');
    $raw = DB::table('agents')->where('id', $id)->first();
    expect($raw->id_number)->not->toContain('880415')->and($raw->id_number_hash)->toHaveLength(64);

    $res = $this->getJson('/api/admin/agent-applications', ['Authorization' => 'Bearer '.tokenFor('admin')])->assertOk();
    expect($res->getContent())->not->toContain('880415')->not->toContain('id_number');
    $res->assertJsonPath('data.0.registration_no', '••••••-••-6342')->assertJsonPath('data.0.org_type', 'individu');
});

it('checks an individual\'s MyKad and identity documents', function () {
    $this->postJson('/api/agent-applications', personApplication(['registration_no' => '881345-02-6342', 'documents' => [['type' => 'ic_copy', 'file_name' => 'mykad.pdf']]]))
        ->assertStatus(422)->assertJsonPath('error.fields.registration_no', 'No. MyKad tidak sah')
        ->assertJsonPath('error.fields.documents', 'Salinan MyKad, foto diri bersama MyKad dan penyata bank wajib dimuat naik')
        ->assertJsonMissingPath('error.fields.contact\.name')->assertJsonMissingPath('error.fields.contact\.position');
    $this->postJson('/api/agent-applications', personApplication(['registration_no' => '12345']))->assertStatus(422)->assertJsonPath('error.fields.registration_no', 'No. MyKad tidak sah');
});

it('requires an individual to be 18 or over', function () {
    $this->travelTo(now()->setDate(2026, 12, 21));
    $this->postJson('/api/agent-applications', personApplication(['registration_no' => '081222-10-5527']))
        ->assertStatus(422)->assertJsonPath('error.fields.registration_no', 'Pemohon mesti berumur 18 tahun ke atas');
    $this->postJson('/api/agent-applications', personApplication(['registration_no' => '081221-10-5527']))->assertCreated();
    expect(Text::myKadAge('550101-10-5527'))->toBe(71);
});

it('asks an organisation for the MyKad of the person in charge', function () {
    $this->postJson('/api/agent-applications', application(['documents' => [['type' => 'registration_cert', 'file_name' => 'sijil.pdf']]]))
        ->assertStatus(422)->assertJsonPath('error.fields.documents', 'Sijil pendaftaran organisasi dan salinan MyKad orang yang bertanggungjawab wajib dimuat naik');
});

it('deletes a rejected application\'s documents and MyKad after 90 days', function () {
    Storage::fake();
    $id = $this->post('/api/agent-applications', personApplication(['documents' => [
        ['type' => 'ic_copy', 'file' => UploadedFile::fake()->create('mykad.pdf', 50, 'application/pdf')],
        ['type' => 'selfie_ic', 'file' => UploadedFile::fake()->image('foto.jpg')],
        ['type' => 'bank_statement', 'file' => UploadedFile::fake()->create('penyata.pdf', 50, 'application/pdf')],
    ]]), ['Accept' => 'application/json'])->assertCreated()->json('data.id');
    $path = AgentDocument::query()->where('agent_id', $id)->value('path');
    Storage::assertExists($path);
    $this->postJson("/api/admin/agent-applications/{$id}/reject", ['reason' => 'Foto tidak jelas'], ['Authorization' => 'Bearer '.tokenFor('admin')])->assertOk();

    $this->travel(89)->days();
    $this->artisan('agents:prune-rejected')->assertSuccessful();
    Storage::assertExists($path);

    $this->travel(2)->days();
    $this->artisan('agents:prune-rejected')->expectsOutput('1 applications cleared')->assertSuccessful();
    $a = Agent::query()->findOrFail($id);
    Storage::assertMissing($path);
    expect(AgentDocument::query()->where('agent_id', $id)->count())->toBe(0)->and(AgentPage::query()->where('agent_id', $id)->count())->toBe(0)
        ->and($a->id_number)->toBeNull()->and($a->id_number_hash)->toBeNull()->and($a->bank_account)->toBe('')
        ->and($a->registration_no)->toBe('••••••-••-6342')->and($a->documents_purged_at)->not->toBeNull();
    $this->artisan('agents:prune-rejected')->expectsOutput('0 applications cleared');
});

it('allows one ejen account per MyKad, unless the earlier application was rejected', function () {
    $id = $this->postJson('/api/agent-applications', personApplication())->assertCreated()->json('data.id');
    $this->postJson('/api/agent-applications', personApplication(['suggested_code' => 'NHA09', 'registration_no' => '880415 02 6342']))
        ->assertStatus(422)->assertJsonPath('error.fields.registration_no', 'No. MyKad ini sudah didaftarkan sebagai ejen');
    Agent::query()->whereKey($id)->update(['status' => 'ditolak']);
    $this->postJson('/api/agent-applications', personApplication(['suggested_code' => 'NHA09']))->assertCreated();
});

it('approves an application: code, page published, links, login and the set-password link', function () {
    makeProgramme();
    $id = $this->postJson('/api/agent-applications', application())->json('data.id');
    $admin = ['Authorization' => 'Bearer '.tokenFor('admin')];

    $this->getJson('/api/admin/agent-applications', $admin)->assertOk()->assertJsonPath('data.0.bank_account_masked', '·····6789')
        ->assertJsonMissingPath('data.0.bank_account');
    $this->getJson('/api/admin/agent-pages?status=menunggu_semakan', $admin)->assertOk()->assertJsonPath('data.0.agent_status', 'menunggu');
    $this->postJson('/api/admin/agent-pages/KGS09/approve', [], $admin)->assertStatus(422);

    $this->postJson("/api/admin/agent-applications/{$id}/approve", ['code' => 'KGS10', 'special_rate' => 6], $admin)->assertOk()
        ->assertJsonPath('data.code', 'KGS10')->assertJsonPath('data.status', 'aktif')->assertJsonPath('data.special_rate', 6);
    $a = Agent::query()->findOrFail($id);
    expect($a->page->status)->toBe('diterbitkan')->and($a->page->published['tagline'])->toBe('Koperasi warga pendidik Selangor')
        ->and(ReferralLink::query()->where('agent_id', $id)->count())->toBe(2)
        ->and(User::query()->where('email', 'rosmah@koperasi.my')->value('role'))->toBe('agen');

    $url = null;
    Mail::assertQueued(StaffMail::class, function ($m) use (&$url) {
        $url = $m->data['setPasswordUrl'] ?? null;

        return $m->template === 'ejen_diluluskan';
    });
    parse_str((string) parse_url((string) $url, PHP_URL_QUERY), $q);
    $this->get("/kata-laluan?token={$q['token']}&email=rosmah@koperasi.my")->assertOk()->assertSee('Tetapkan kata laluan');
    $this->post('/kata-laluan', ['token' => $q['token'], 'email' => 'rosmah@koperasi.my', 'password' => 'Rahsia-12345', 'password_confirmation' => 'Rahsia-12345'])
        ->assertOk()->assertSee('Kata laluan telah ditetapkan');
    $this->postJson('/api/auth/login', ['email' => 'rosmah@koperasi.my', 'password' => 'Rahsia-12345'])->assertOk()
        ->assertJsonPath('data.role', 'agen')->assertJsonPath('data.subject_id', 'KGS10');
});

it('rejects an application with a reason', function () {
    $id = $this->postJson('/api/agent-applications', application())->json('data.id');
    $admin = ['Authorization' => 'Bearer '.tokenFor('admin')];
    $this->postJson("/api/admin/agent-applications/{$id}/reject", ['reason' => ''], $admin)->assertStatus(422);
    $this->postJson("/api/admin/agent-applications/{$id}/reject", ['reason' => 'Dokumen tidak lengkap'], $admin)->assertOk()->assertJsonPath('data.status', 'ditolak');
    expect(AgentPage::query()->value('status'))->toBe('ditolak');
});

it('serves the public page: starter, opt-in contact only, featured programme', function () {
    $p = makeProgramme();
    $a = makeAgent();
    $this->getJson('/api/agents/kgs01/page')->assertOk()->assertJsonPath('data.active', true)->assertJsonPath('data.starter', true)
        ->assertJsonPath('data.content.tagline', 'Koperasi di Selangor yang menyokong program qurban luar negara.')
        ->assertJsonMissingPath('data.bank_name')->assertJsonMissingPath('data.registration_no');

    AgentPage::query()->create(['agent_id' => $a->id, 'status' => 'diterbitkan', 'published' => pageContent([
        'contact' => ['show_whatsapp' => false, 'whatsapp' => '012-3456789', 'show_email' => true, 'email' => 'tanya@kgs.my'],
        'gallery' => [['id' => 'g1', 'url' => null, 'caption' => 'x']],
    ])]);
    $this->getJson('/api/agents/KGS01/page?programme=chad-2027')->assertOk()->assertJsonPath('data.starter', false)
        ->assertJsonPath('data.content.contact.whatsapp', '')->assertJsonPath('data.content.contact.email', 'tanya@kgs.my')
        ->assertJsonCount(0, 'data.content.gallery')->assertJsonPath('data.featured_slug', 'chad-2027')
        ->assertJsonPath('data.programmes.0.programme.slug', $p->slug);
    $this->getJson('/api/agents/KGS01/page?programme=tiada')->assertJsonPath('data.featured_closed', true);
    $this->getJson('/api/agents/NOPE1/page')->assertOk()->assertJsonPath('data', ['active' => false, 'code' => 'NOPE1']);
});

it('counts clicks, and a suspended agent or a taken-down page stops crediting', function () {
    makeProgramme();
    $a = makeAgent();
    app(AgentStats::class)->ensureLinks($a);

    $this->getJson('/api/referrals/kgs01?programme=chad-2027')->assertOk()->assertJsonPath('data.valid', true)->assertJsonPath('data.org_name', 'Koperasi KGS01');
    $this->getJson('/api/referrals/KGS01?validate_only=1')->assertOk();
    expect((int) ReferralLink::query()->sum('clicks'))->toBe(1);

    AgentPage::query()->create(['agent_id' => $a->id, 'status' => 'diturunkan', 'published' => pageContent()]);
    $this->getJson('/api/referrals/KGS01')->assertJsonPath('data.valid', false);
    $this->getJson('/api/agents/KGS01/page')->assertJsonPath('data.active', false);
    $ref = $this->postJson('/api/bookings', bookingInput(['referral_code' => 'KGS01']))->json('data.ref');
    expect(Booking::query()->findOrFail($ref)->agent_id)->toBeNull();
});

it('gives the ejen portal figures without any personal data', function () {
    makeProgramme();
    $a = makeAgent();
    app(AgentStats::class)->ensureLinks($a);
    $this->getJson('/api/referrals/KGS01');
    bookAndPay($this, ['referral_code' => 'KGS01']);
    $h = ['Authorization' => 'Bearer '.agentToken($a)];

    $this->getJson('/api/agen/summary', $h)->assertOk()->assertJsonPath('data.funnel', ['clicks' => 1, 'bookings_started' => 1, 'paid_bookings' => 1])
        ->assertJsonPath('data.commission_earned_sen', 7600)->assertJsonPath('data.agent.bank_account_masked', '·····9012');
    $this->getJson('/api/agen/links', $h)->assertOk()->assertJsonPath('data.0.path', '/e/KGS01')->assertJsonPath('data.1.path', '/e/KGS01/chad-2027')
        ->assertJsonPath('data.1.paid_bookings', 1);
    $tx = $this->getJson('/api/agen/transactions', $h)->assertOk()->assertJsonPath('data.0.commission_sen', 7600)->assertJsonPath('meta.total', 1);
    expect($tx->getContent())->not->toContain('Siti')->not->toContain('siti@example.com')->not->toContain('Ahmad')->not->toContain('6789');
    $csv = $this->get('/api/agen/transactions?format=csv', $h)->assertOk()->streamedContent();
    expect($csv)->toContain('Rujukan')->not->toContain('Siti');

    $this->patchJson('/api/agen/profile', ['bank_change_request' => ['bank_name' => 'CIMB', 'bank_account' => '8000123456']], $h)->assertOk()
        ->assertJsonPath('data.bank_account_masked', '·····9012');
    expect(AgentBankChangeRequest::query()->count())->toBe(1);
});

it('runs the page draft workflow and the admin review', function () {
    $a = makeAgent();
    $h = ['Authorization' => 'Bearer '.agentToken($a)];
    $admin = ['Authorization' => 'Bearer '.tokenFor('admin')];

    $this->getJson('/api/agen/page', $h)->assertOk()->assertJsonPath('data.page', null)->assertJsonPath('data.starter.tagline', 'Koperasi di Selangor yang menyokong program qurban luar negara.');
    $this->putJson('/api/agen/page/draft', pageContent(['tagline' => str_repeat('x', 121), 'socials' => [['kind' => 'facebook', 'url' => 'https://instagram.com/x']]]), $h)
        ->assertStatus(422)->assertJsonPath('error.fields.tagline', 'Maksimum 120 aksara')->assertJsonPath('error.fields.socials', 'Pautan Facebook mesti ke facebook.com');
    $this->postJson('/api/agen/page/submit', [], $h)->assertStatus(422);

    $this->putJson('/api/agen/page/draft', pageContent(['message' => 'Bank in ke akaun koperasi, RM320 sahaja.']), $h)->assertOk()->assertJsonPath('data.page.status', 'draf');
    $this->postJson('/api/agen/page/submit', [], $h)->assertOk()->assertJsonPath('data.page.status', 'menunggu_semakan');
    $this->postJson('/api/agen/page/withdraw', [], $h)->assertOk()->assertJsonPath('data.page.status', 'draf');
    $this->postJson('/api/agen/page/submit', [], $h)->assertOk();

    $review = $this->getJson('/api/admin/agent-pages', $admin)->assertOk()->json('data.0');
    expect(collect($review['flags'])->pluck('reason')->all())->toContain('Kedengaran seperti arahan bayaran: ejen tidak boleh menerima wang', 'Harga dalam teks: harga rasmi dipaparkan oleh sistem')
        ->and($review['changed'])->toBe(['logoUrl', 'tagline', 'message']);

    $this->postJson('/api/admin/agent-pages/KGS01/reject', ['note' => ''], $admin)->assertStatus(422);
    $this->postJson('/api/admin/agent-pages/KGS01/reject', ['note' => 'Buang arahan bayaran'], $admin)->assertOk()->assertJsonPath('data.page.status', 'ditolak');
    $this->putJson('/api/agen/page/draft', pageContent(), $h)->assertOk();
    $this->postJson('/api/agen/page/submit', [], $h);
    $this->postJson('/api/admin/agent-pages/KGS01/approve', [], $admin)->assertOk()->assertJsonPath('data.page.status', 'diterbitkan');
    $this->getJson('/api/agents/KGS01/page')->assertJsonPath('data.content.tagline', 'Koperasi warga pendidik Selangor');

    $this->postJson('/api/admin/agent-pages/KGS01/takedown', ['note' => 'Aduan'], $admin)->assertOk();
    $this->putJson('/api/agen/page/draft', pageContent(), $h)->assertStatus(403);
    $this->postJson('/api/admin/agent-pages/KGS01/restore', [], $admin)->assertOk()->assertJsonPath('data.page.status', 'diterbitkan');
    Mail::assertQueued(StaffMail::class, fn ($m) => $m->template === 'halaman_disemak' && $m->data['action'] === 'turunkan');
});

it('suspends, reactivates and changes the rate for future commissions only', function () {
    makeProgramme();
    makeAgent();
    $admin = ['Authorization' => 'Bearer '.tokenFor('admin')];
    bookAndPay($this, ['referral_code' => 'KGS01']);

    $this->patchJson('/api/admin/agents/KGS01/rate', ['special_rate' => 7.5], $admin)->assertOk()->assertJsonPath('data.special_rate', 7.5);
    bookAndPay($this, ['referral_code' => 'KGS01', 'quantity' => 1, 'participants' => ['Ali bin Abu']]);
    expect(Commission::query()->orderBy('created_at')->pluck('rate_bp')->all())->toBe([500, 750]);

    $this->postJson('/api/admin/agents/KGS01/suspend', ['reason' => 'Siasatan'], $admin)->assertOk()->assertJsonPath('data.status', 'digantung');
    $this->getJson('/api/referrals/KGS01')->assertJsonPath('data.valid', false);
    $this->getJson('/api/admin/agents/KGS01', $admin)->assertOk()->assertJsonPath('data.performance.paid_bookings', 2);
    $this->getJson('/api/penganjur/agents/performance', ['Authorization' => 'Bearer '.tokenFor('penganjur')])->assertOk()->assertJsonPath('data.0.status', 'digantung');
    $this->postJson('/api/admin/agents/KGS01/reactivate', [], $admin)->assertOk()->assertJsonPath('data.status', 'aktif');
});

it('computes the same flags, errors and changed fields as the front end', function () {
    $cases = json_decode((string) file_get_contents(__DIR__.'/../Fixtures/agent-page-flags.json'), true);
    $clean = $cases[0]['content'];
    foreach ($cases as $c) {
        expect(AgentPageRules::flags($c['content']))->toBe($c['flags'], "flags: {$c['name']}")
            ->and(AgentPageRules::validate($c['content']))->toEqual($c['errors'], "errors: {$c['name']}")
            ->and(AgentPageRules::changedKeys($c['content'], $clean))->toBe($c['changed_vs_clean'], "changed: {$c['name']}")
            ->and(AgentPageRules::changedKeys($c['content'], null))->toBe($c['changed_vs_null'], "changed vs null: {$c['name']}");
    }
});
