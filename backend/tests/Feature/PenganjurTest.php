<?php

use App\Mail\BookingMail;
use App\Mail\StaffMail;
use App\Models\Agent;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\Commission;
use App\Models\DistributionReport;
use App\Models\Package;
use App\Models\RetiredTag;
use App\Models\StatusEvent;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    makeProgramme();
    $this->h = ['Authorization' => 'Bearer '.tokenFor('penganjur')];
});

function tagsOf(string $ref): array
{
    return BookingParticipant::query()->where('booking_ref', $ref)->orderBy('position')->with('animal')->get()
        ->map(fn ($p) => $p->animal?->tag.'#'.$p->share_no)->all();
}

it('moves a name to the lowest free share, recounts, records and emails once', function () {
    $a = bookAndPay($this, ['quantity' => 6, 'participants' => names(6, 'A')]);
    $b = bookAndPay($this, ['quantity' => 2, 'participants' => names(2, 'B')]); // C-001#7, C-002#1
    Mail::fake();

    $this->postJson('/api/penganjur/allocations/move', ['booking_ref' => $b, 'index' => 1, 'to_tag' => 'C-001'], $this->h)->assertStatus(409);
    $this->postJson('/api/penganjur/allocations/move', ['booking_ref' => $a, 'index' => 0, 'to_tag' => 'C-002'], $this->h)->assertOk()
        ->assertJsonPath('data', ['changed_bookings' => [$a], 'emails_sent' => 1]);
    $this->postJson('/api/penganjur/allocations/move', ['booking_ref' => $b, 'index' => 1, 'to_tag' => 'C-001'], $this->h)->assertOk();

    expect(tagsOf($b))->toBe(['C-001#7', 'C-001#1'])->and(tagsOf($a)[0])->toBe('C-002#2')
        ->and(Animal::query()->where('tag', 'C-001')->first()->only(['shares_filled', 'status']))->toBe(['shares_filled' => 7, 'status' => 'penuh'])
        ->and(Animal::query()->where('tag', 'C-002')->value('shares_filled'))->toBe(1)
        ->and(StatusEvent::query()->where('subject_id', $b)->where('status', 'agihan_dikemas_kini')->value('note'))->toBe('B Nombor 2: C-002 bhg 1 → C-001 bhg 1');
    Mail::assertQueued(BookingMail::class, 2);
    Mail::assertQueued(BookingMail::class, fn ($m) => $m->template === 'pindah' && $m->data['rows'][0] === ['B Nombor 2', 'C-002 bhg 1 → C-001 bhg 1']);
});

it('swaps two names and refuses whole-cow names and slaughtered cows', function () {
    $a = bookAndPay($this, ['quantity' => 6, 'participants' => names(6, 'A')]);
    $b = bookAndPay($this, ['quantity' => 2, 'participants' => names(2, 'B')]);
    $cow = bookAndPay($this, ['package_type' => 'seekor_lembu', 'quantity' => 1, 'participants' => names(7, 'C')]);

    $this->postJson('/api/penganjur/allocations/swap', ['a' => ['booking_ref' => $a, 'index' => 0], 'b' => ['booking_ref' => $b, 'index' => 1]], $this->h)->assertOk()
        ->assertJsonPath('data.emails_sent', 2);
    expect(tagsOf($a)[0])->toBe('C-002#1')->and(tagsOf($b)[1])->toBe('C-001#1');

    $this->postJson('/api/penganjur/allocations/move', ['booking_ref' => $cow, 'index' => 0, 'to_tag' => 'C-002'], $this->h)->assertStatus(422);
    Animal::query()->where('tag', 'C-002')->update(['status' => 'disembelih']);
    $this->postJson('/api/penganjur/allocations/move', ['booking_ref' => $a, 'index' => 1, 'to_tag' => 'C-002'], $this->h)->assertStatus(409)
        ->assertJsonPath('error.message', 'C-002 telah disembelih. Nama tidak boleh dipindah selepas lafaz.');
});

it('brings a split booking onto one cow by swapping out one-name bookings', function () {
    bookAndPay($this, ['quantity' => 5, 'participants' => names(5, 'A')]);
    $one = bookAndPay($this, ['quantity' => 1, 'participants' => ['Solo Satu']]);   // C-001#6
    $split = bookAndPay($this, ['quantity' => 2, 'participants' => names(2, 'S')]); // C-001#7, C-002#1

    $this->postJson('/api/penganjur/allocations/move-booking', ['booking_ref' => $split, 'to_tag' => 'C-001'], $this->h)->assertOk()
        ->assertJsonPath('data.changed_bookings', [$split, $one]);
    expect(tagsOf($split))->toBe(['C-001#7', 'C-001#6'])->and(tagsOf($one))->toBe(['C-002#1']);
});

it('empties a cow to open cows and a new cow, then deletes it and retires the tag', function () {
    bookAndPay($this, ['quantity' => 3, 'participants' => names(3, 'A')]);
    $cow = bookAndPay($this, ['package_type' => 'seekor_lembu', 'quantity' => 1, 'participants' => names(7, 'C')]); // C-002
    $this->getJson('/api/penganjur/animals/C-002/allocation', $this->h)->assertOk()->assertJsonCount(7, 'data.slots')->assertJsonPath('data.deletable', false);

    $this->postJson('/api/penganjur/animals/C-002/empty', [], $this->h)->assertOk()->assertJsonPath('data.changed_bookings', [$cow]);
    expect(array_unique(array_map(fn ($t) => explode('#', $t)[0], tagsOf($cow))))->toBe(['C-003']);
    $this->getJson('/api/penganjur/animals/C-002/allocation', $this->h)->assertJsonPath('data.deletable', true);
    $this->deleteJson('/api/penganjur/animals/C-001', [], $this->h)->assertStatus(409);
    $this->deleteJson('/api/penganjur/animals/C-002', [], $this->h)->assertNoContent();
    expect(RetiredTag::query()->pluck('tag')->all())->toBe(['C-002']);
    $this->postJson('/api/penganjur/animals', ['programme_id' => Animal::query()->value('programme_id'), 'type' => 'lembu', 'local_cost' => null], $this->h)
        ->assertCreated()->assertJsonPath('data.tag', 'C-004');
});

it('refunds before slaughter: shares, quota and commission released', function () {
    makeAgent();
    $ref = bookAndPay($this, ['referral_code' => 'KGS01']);
    $this->postJson("/api/penganjur/bookings/{$ref}/refund", ['reason' => 'Permintaan pelanggan'], $this->h)->assertOk()
        ->assertJsonPath('data.status', 'dipulangkan')->assertJsonPath('data.commission.status', 'ditarik_balik')
        ->assertJsonPath('data.participants.0.animal_tag', null)->assertJsonPath('data.events.3.status', 'dipulangkan');
    expect(Package::query()->where('type', 'bahagian_lembu')->value('sold'))->toBe(0)
        ->and(Animal::query()->value('shares_filled'))->toBe(0)->and(Commission::query()->value('status'))->toBe('ditarik_balik');
    $this->postJson("/api/penganjur/bookings/{$ref}/refund", ['reason' => 'x'], $this->h)->assertStatus(409);

    $other = bookAndPay($this);
    Animal::query()->update(['status' => 'disembelih']);
    $this->postJson("/api/penganjur/bookings/{$other}/refund", ['reason' => 'x'], $this->h)->assertStatus(409);
});

it('moves animal status forward only, emails on slaughter, and gives the lafaz names', function () {
    $ref = bookAndPay($this);
    Mail::fake();
    $this->getJson('/api/penganjur/animals/C-001/lafaz', $this->h)->assertOk()->assertJsonPath('data.names.1', ['n' => 2, 'name' => 'Aminah binti Abu', 'booking_ref' => $ref]);
    $this->patchJson('/api/penganjur/animals/C-001/status', ['status' => 'disembelih'], $this->h)->assertOk()->assertJsonPath('data.status', 'disembelih');
    $this->patchJson('/api/penganjur/animals/C-001/status', ['status' => 'penuh'], $this->h)->assertStatus(409);
    Mail::assertQueued(BookingMail::class, fn ($m) => $m->template === 'disembelih');
    $this->getJson('/api/penganjur/animals?status=disembelih', $this->h)->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.names.0', 'Ahmad bin Ali');
});

it('lists and searches bookings, shows detail, and resends the receipt', function () {
    $ref = bookAndPay($this);
    $this->getJson('/api/penganjur/bookings?search=siti&sort=-createdAt', $this->h)->assertOk()->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.customer_email', 'siti@example.com');
    $this->getJson('/api/penganjur/bookings?search=tiada', $this->h)->assertJsonPath('meta.total', 0);
    $this->getJson("/api/penganjur/bookings/{$ref}", ['Authorization' => 'Bearer '.tokenFor('admin')])->assertOk()->assertJsonCount(1, 'data.payments');
    $this->postJson("/api/penganjur/bookings/{$ref}/resend-email", [], $this->h)->assertOk()->assertJsonPath('data.sent_to', 'siti@example.com');
    $this->postJson("/api/penganjur/bookings/{$ref}/resend-email", [], ['Authorization' => 'Bearer '.tokenFor('admin')])->assertStatus(403);
    expect($this->get('/api/penganjur/bookings?format=csv', $this->h)->streamedContent())->toContain($ref);
});

it('exports customer contact details only with marketing consent', function () {
    bookAndPay($this);
    bookAndPay($this, ['payer' => ['email' => 'tiada@example.com', 'email_confirmation' => 'tiada@example.com', 'name' => 'Tanpa Izin'], 'marketing_consent' => false]);
    $this->getJson('/api/penganjur/customers?consent=ya', $this->h)->assertOk()->assertJsonPath('meta.total', 1);
    $csv = $this->get('/api/penganjur/customers?format=csv', $this->h)->streamedContent();
    expect($csv)->toContain('siti@example.com')->not->toContain('tiada@example.com')->toContain('Tanpa Izin');
    $this->getJson('/api/admin/customers', ['Authorization' => 'Bearer '.tokenFor('admin')])->assertOk()->assertJsonPath('meta.total', 2);
});

it('summarises the season', function () {
    makeAgent();
    bookAndPay($this, ['referral_code' => 'KGS01']);
    $this->postJson('/api/bookings', bookingInput());
    $this->getJson('/api/penganjur/summary', $this->h)->assertOk()->assertJsonPath('data.collected_sen', 152000)
        ->assertJsonPath('data.shares_sold', 2)->assertJsonPath('data.agent_share_pct', 100)->assertJsonPath('data.awaiting_payment', 1)
        ->assertJsonPath('data.by_source.0.code', 'KGS01')->assertJsonPath('data.new_vs_returning.new_customers', 1);
});

it('generates payouts, records payment, and shows the statement to the owning ejen only', function () {
    $a = makeAgent();
    makeAgent('MAF03');
    $this->travelTo(now()->subMonth()->startOfMonth()->addDays(3));
    bookAndPay($this, ['package_type' => 'seekor_lembu', 'quantity' => 1, 'participants' => names(7), 'referral_code' => 'KGS01']);
    bookAndPay($this, ['quantity' => 1, 'participants' => ['Ali bin Abu'], 'referral_code' => 'MAF03']);
    $this->travelBack();

    $this->postJson('/api/penganjur/payouts/generate', [], $this->h)->assertOk()->assertJsonPath('data', ['created' => 1, 'rolled_over' => ['MAF03']]);
    $id = $this->getJson('/api/penganjur/payouts', $this->h)->assertOk()->assertJsonPath('data.0.amount_sen', 26000)->json('data.0.id');
    expect($id)->toBe('BK-'.now()->year.'-001');

    $this->postJson("/api/penganjur/payouts/{$id}/record-payment", ['paid_at' => now()->toDateString(), 'bank_ref' => ''], $this->h)->assertStatus(422);
    $this->postJson("/api/penganjur/payouts/{$id}/record-payment", ['paid_at' => now()->toDateString(), 'bank_ref' => 'IBG-77'], $this->h)->assertOk()->assertJsonPath('data.status', 'dibayar');
    Mail::assertQueued(StaffMail::class, fn ($m) => $m->template === 'bayaran_komisen');

    $this->getJson("/api/penganjur/payouts/{$id}/statement", ['Authorization' => 'Bearer '.agentToken($a)])->assertOk()->assertJsonPath('data.lines.0.rate', 5);
    $other = Agent::query()->where('code', 'MAF03')->firstOrFail();
    $this->getJson("/api/penganjur/payouts/{$id}/statement", ['Authorization' => 'Bearer '.agentToken($other)])->assertStatus(404);
});

it('invites an implementer with a login, assigns programmes, and reviews reports with an email', function () {
    $ref = bookAndPay($this);
    $pid = Animal::query()->value('programme_id');
    $id = $this->postJson('/api/penganjur/implementers', ['name' => 'Rakan Sudan', 'country' => 'Sudan', 'contact_name' => 'Omar', 'contact_email' => 'Omar@sudan.example',
        'contact_phone' => '+249000', 'programme_ids' => [$pid]], $this->h)->assertCreated()->json('data.id');
    expect(User::query()->where('email', 'omar@sudan.example')->value('role'))->toBe('pelaksana');
    Mail::assertQueued(StaffMail::class, fn ($m) => $m->template === 'jemputan');
    $this->putJson("/api/penganjur/implementers/{$id}/programmes", ['programme_ids' => []], $this->h)->assertOk()->assertJsonPath('data.programme_ids', []);

    $r = DistributionReport::query()->create(['id' => 'rpt_1', 'client_uuid' => 'u1', 'programme_id' => $pid, 'location' => 'Kampung Gaoui', 'date' => '2027-05-18',
        'est_families' => 420, 'meat_packs' => 860, 'animal_tags' => ['C-001'], 'photos' => [], 'submitted_by' => 'imp-td', 'submitted_at' => now()]);
    $this->getJson('/api/penganjur/reports', $this->h)->assertOk()->assertJsonPath('data.0.submitted_by_name', 'Mahamat');
    $this->postJson("/api/penganjur/reports/{$r->id}/review", [], $this->h)->assertOk()->assertJsonPath('data.reviewed', true);
    Mail::assertQueued(BookingMail::class, fn ($m) => $m->template === 'laporan' && $m->data['rows'][1] === ['Keluarga menerima', '420']);
    expect(Booking::query()->findOrFail($ref)->status)->toBe('dibayar');
});
