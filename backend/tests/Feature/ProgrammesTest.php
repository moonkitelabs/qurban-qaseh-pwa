<?php

use App\Models\Animal;
use App\Models\AuditLog;
use App\Models\Programme;

it('lists open programmes as cards with offered packages only', function () {
    $p = makeProgramme();
    Programme::query()->create([...$p->only(['title', 'country', 'region', 'description', 'cover_label', 'implementer_id', 'season', 'slaughter_start', 'slaughter_end', 'opens_at', 'closes_at', 'tag_prefix']), 'slug' => 'draf-1', 'status' => 'draf', 'highlights' => [], 'gallery' => [], 'partner_note' => '']);
    Animal::query()->create(['programme_id' => $p->id, 'tag' => 'C-001', 'type' => 'lembu', 'shares_filled' => 4, 'status' => 'mengisi', 'implementer_id' => 'imp-td']);

    $res = $this->getJson('/api/programmes')->assertOk();
    expect($res->json('data'))->toHaveCount(1)
        ->and($res->json('data.0'))->toMatchArray(['slug' => 'chad-2027', 'price_from_sen' => 76000, 'is_full' => false, 'is_closed' => false, 'filling_animal' => ['tag' => 'C-001', 'shares_filled' => 4]])
        ->and(collect($res->json('data.0.packages'))->pluck('type')->all())->toBe(['bahagian_lembu', 'seekor_lembu'])
        ->and($res->json('data.0.slaughter_start'))->toBe('2027-05-16');

    $this->getJson('/api/programmes/draf-1')->assertStatus(404);
    $this->getJson('/api/programmes/chad-2027')->assertOk()->assertJsonPath('data.cover_label', 'Chad');
});

function programmeInput(array $over = []): array
{
    return array_replace([
        'title' => 'Korban Chad Timur 2027', 'slug' => 'chad-timur-2027', 'country' => 'Chad', 'region' => 'Abéché', 'description' => 'Program baharu.',
        'cover_label' => 'Chad Timur', 'implementer_id' => 'imp-td', 'slaughter_start' => '2027-05-16', 'slaughter_end' => '2027-05-19',
        'opens_at' => '2027-01-01T00:00:00+08:00', 'closes_at' => '2027-05-10T23:59:00+08:00', 'cattle_quota' => 30, 'goat_quota' => 50,
        'tag_prefix' => 'CT-', 'local_cost_per_cow' => null, 'local_currency' => null,
        'packages' => [['type' => 'bahagian_lembu', 'price_sen' => 76000, 'quota' => 140], ['type' => 'seekor_lembu', 'price_sen' => 520000, 'quota' => 10]],
        'seo_title' => '', 'seo_description' => '', 'cover_url' => null,
        'highlights' => [['icon' => 'lembu', 'title' => 'Lembu tempatan', 'text' => 'Dibeli di pasar tempatan.']],
        'gallery' => [['id' => 'g1', 'url' => null, 'caption' => 'Pasar', 'link_url' => null]], 'partner_note' => 'Dengan kerjasama NCIA', 'publish' => true,
    ], $over);
}

it('lets the Penganjur create and update a programme, with goat quota 0 when Kambing is not offered', function () {
    makeImplementer();
    $t = tokenFor('penganjur');

    $res = $this->withToken($t)->postJson('/api/penganjur/programmes', programmeInput())->assertCreated();
    expect($res->json('data'))->toMatchArray(['status' => 'dibuka', 'season' => '1448H', 'goat_quota' => 0, 'partner_note' => 'Dengan kerjasama NCIA'])
        ->and($res->json('data.id'))->toStartWith('prg_')
        ->and($res->json('data.highlights.0.title'))->toBe('Lembu tempatan');
    $id = $res->json('data.id');

    $this->withToken($t)->postJson('/api/penganjur/programmes', programmeInput())->assertStatus(422)->assertJsonPath('error.fields.slug', 'Slug telah digunakan');
    $this->withToken($t)->postJson('/api/penganjur/programmes', programmeInput(['slug' => 'Bad Slug']))->assertJsonPath('error.fields.slug', 'Format slug tidak sah');
    $this->withToken($t)->postJson('/api/penganjur/programmes', programmeInput(['slug' => 'x-1', 'packages' => []]))->assertStatus(422);

    $this->withToken($t)->putJson("/api/penganjur/programmes/{$id}", programmeInput(['publish' => false, 'packages' => [['type' => 'bahagian_lembu', 'price_sen' => 80000, 'quota' => 140]]]))
        ->assertOk()->assertJsonPath('data.status', 'draf')->assertJsonCount(1, 'data.packages');
    expect(AuditLog::query()->pluck('action')->all())->toContain('Cipta program Korban Chad Timur 2027');
});

it('refuses to drop a package that has bookings', function () {
    $p = makeProgramme();
    $p->packages()->where('type', 'seekor_lembu')->update(['sold' => 1]);
    $t = tokenFor('penganjur');

    $this->withToken($t)->putJson("/api/penganjur/programmes/{$p->id}", programmeInput(['slug' => 'chad-2027', 'packages' => [['type' => 'bahagian_lembu', 'price_sen' => 76000, 'quota' => 70]]]))
        ->assertStatus(422)->assertJsonPath('error.fields.packages', 'Seekor lembu (7 bahagian) sudah ditempah');
});

it('publishes and closes programmes, and keeps admin read-only', function () {
    $p = makeProgramme(['status' => 'draf']);
    $t = tokenFor('penganjur');
    $this->withToken($t)->postJson("/api/penganjur/programmes/{$p->id}/publish", ['status' => 'dibuka'])->assertOk()->assertJsonPath('data.status', 'dibuka');
    $this->withToken($t)->postJson("/api/penganjur/programmes/{$p->id}/close", ['status' => 'ditutup'])->assertOk()->assertJsonPath('data.status', 'ditutup');

    app('auth')->forgetGuards();
    $admin = tokenFor('admin');
    $this->withToken($admin)->getJson('/api/penganjur/programmes')->assertOk();
    $this->withToken($admin)->postJson('/api/penganjur/programmes', programmeInput())->assertStatus(403);
});
