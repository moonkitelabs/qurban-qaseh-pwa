<?php

use App\Mail\BookingMail;
use App\Models\Animal;
use App\Models\DistributionReport;
use App\Models\MediaItem;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Mail::fake();
    Storage::fake('local');
    $this->programme = makeProgramme();
    $this->h = ['Authorization' => 'Bearer '.tokenFor('pelaksana', ['implementer_id' => 'imp-td', 'name' => 'Mahamat'])];
});

it('lists assigned animals with names only, in English', function () {
    $ref = bookAndPay($this);
    $this->getJson('/api/pelaksana/animals', $this->h)->assertOk()->assertJsonPath('data.0.tag', 'C-001')->assertJsonPath('data.0.names_count', 2);
    $res = $this->getJson('/api/pelaksana/animals/C-001', $this->h)->assertOk()->assertJsonPath('data.names', ['Ahmad bin Ali', 'Aminah binti Abu']);
    expect($res->getContent())->not->toContain('siti@example.com')->not->toContain('Siti')->not->toContain($ref);

    $other = ['Authorization' => 'Bearer '.tokenFor('pelaksana', ['implementer_id' => makeImplementer('imp-x')->id])];
    $this->getJson('/api/pelaksana/animals/C-001', $other)->assertStatus(404)->assertJsonPath('error.message', 'Animal not found.');
});

it('moves status forward only and emails payers on slaughter', function () {
    bookAndPay($this);
    Mail::fake();
    $this->patchJson('/api/pelaksana/animals/C-001/status', ['status' => 'disembelih'], $this->h)->assertOk()->assertJsonPath('data.status', 'disembelih');
    $this->patchJson('/api/pelaksana/animals/C-001/status', ['status' => 'disembelih'], $this->h)->assertStatus(409)->assertJsonPath('error.message', 'Status can only move forward.');
    $this->patchJson('/api/pelaksana/animals/C-001/status', ['status' => 'penuh'], $this->h)->assertStatus(422);
    Mail::assertQueued(BookingMail::class, fn ($m) => $m->template === 'disembelih');
});

it('uploads media through a signed URL and completes it', function () {
    bookAndPay($this);
    $this->postJson('/api/pelaksana/media/upload-url', ['animal_tag' => 'C-001', 'type' => 'photo', 'mime' => 'image/jpeg', 'size_bytes' => 20 * 1024 * 1024, 'label' => 'x'], $this->h)
        ->assertStatus(422)->assertJsonPath('error.message', 'Photo must be 15 MB or less.');
    $r = $this->postJson('/api/pelaksana/media/upload-url', ['animal_tag' => 'C-001', 'type' => 'video', 'mime' => 'video/mp4', 'size_bytes' => 1000,
        'captured_at' => now()->toIso8601String(), 'label' => 'Sembelihan C-001'], $this->h)->assertOk();
    $id = $r->json('data.media_id');
    config(['korban.demo' => false]);
    $this->postJson("/api/pelaksana/media/{$id}/complete", [], $this->h)->assertStatus(409);

    $path = parse_url($r->json('data.upload_url'), PHP_URL_PATH).'?'.parse_url($r->json('data.upload_url'), PHP_URL_QUERY);
    $this->call('PUT', $path, [], [], [], ['CONTENT_TYPE' => 'video/mp4'], 'not-really-a-video')->assertOk();
    $this->call('PUT', '/uploads/media/'.$id, [], [], [], [], 'x')->assertStatus(403);
    $this->postJson("/api/pelaksana/media/{$id}/complete", [], $this->h)->assertOk()->assertJsonPath('data.state', 'dimuat_naik');
    expect(Storage::disk('local')->exists(MediaItem::query()->value('path')))->toBeTrue();
    $this->getJson('/api/pelaksana/media', $this->h)->assertOk()->assertJsonCount(1, 'data');
});

it('accepts a report once per client_uuid and marks slaughtered animals distributed', function () {
    bookAndPay($this);
    Animal::query()->update(['status' => 'disembelih']);
    $body = ['client_uuid' => 'c7b0', 'programme_id' => $this->programme->id, 'location' => 'Kampung Gaoui', 'date' => '2027-05-18',
        'est_families' => 420, 'meat_packs' => 860, 'animal_tags' => ['C-001'], 'photos' => ['a', 'b'], 'queued_offline' => true];
    $this->postJson('/api/pelaksana/reports', $body, $this->h)->assertStatus(422)->assertJsonPath('error.message', 'Add 3 to 5 photos.');
    $body['photos'] = ['a', 'b', 'c'];
    $id = $this->postJson('/api/pelaksana/reports', $body, $this->h)->assertCreated()->json('data.id');
    $this->postJson('/api/pelaksana/reports', $body, $this->h)->assertOk()->assertJsonPath('data.id', $id);
    expect(DistributionReport::query()->count())->toBe(1)->and(Animal::query()->value('status'))->toBe('diagihkan');
    $this->getJson('/api/pelaksana/reports', $this->h)->assertOk()->assertJsonPath('data.0.programme_title', 'Korban Chad 2027');
});
