<?php

use App\Models\Booking;
use App\Models\Customer;
use App\Models\Package;
use App\Models\Payment;
use App\Models\Programme;
use App\Models\StatusEvent;

beforeEach(fn () => makeProgramme());

it('books as a guest, holds quota and upserts the customer', function () {
    $res = $this->postJson('/api/bookings', bookingInput())->assertCreated();
    expect($res->json('data.ref'))->toBe('KK27-0001')
        ->and($res->json('data.token'))->toMatch('/^[a-z2-9]{6}$/')
        ->and($res->json('data.payment_url'))->toBe('/bayar/KK27-0001');

    $b = Booking::query()->with('participants')->findOrFail('KK27-0001');
    expect($b->amount_sen)->toBe(152000)
        ->and($b->payer_email)->toBe('siti@example.com')
        ->and($b->payer_phone)->toBe('+6012-3456789')
        ->and($b->source)->toBe('carian_terus')
        ->and($b->participants->pluck('name')->all())->toBe(['Ahmad bin Ali', 'Aminah binti Abu'])
        ->and(Package::query()->where('type', 'bahagian_lembu')->value('held'))->toBe(2)
        ->and(Customer::query()->where('email', 'siti@example.com')->value('marketing_consent'))->toBeTrue()
        ->and(StatusEvent::query()->where('subject_id', 'KK27-0001')->value('status'))->toBe('menunggu_bayaran');

    $this->postJson('/api/bookings', bookingInput(['payer' => ['name' => 'Siti Aminah', 'phone' => '0198765432']]))->assertCreated()->assertJsonPath('data.ref', 'KK27-0002');
    expect(Customer::query()->count())->toBe(1)->and(Customer::query()->value('phone'))->toBe('+6019-8765432');
});

it('ignores the price in the request and validates payer and names', function () {
    $this->postJson('/api/bookings', bookingInput(['amount_sen' => 1]))->assertCreated();
    expect(Booking::query()->value('amount_sen'))->toBe(152000);

    $this->postJson('/api/bookings', bookingInput(['payer' => ['email_confirmation' => 'other@example.com', 'phone' => '123']]))
        ->assertStatus(422)->assertJsonPath('error.fields.email_confirmation', 'E-mel tidak sepadan')->assertJsonPath('error.fields.phone', 'No. telefon tidak sah');
    $this->postJson('/api/bookings', bookingInput(['participants' => ['Ahmad bin Ali']]))->assertStatus(422);
    $this->postJson('/api/bookings', bookingInput(['wakalah_accepted' => false]))->assertStatus(422);
});

it('refuses packages the programme does not offer, full quota and closed programmes', function () {
    $this->postJson('/api/bookings', bookingInput(['package_type' => 'kambing', 'quantity' => 1, 'participants' => ['Ahmad bin Ali']]))
        ->assertStatus(422)->assertJsonPath('error.fields.package_type', 'Pakej ini tidak ditawarkan untuk program ini.');

    Package::query()->where('type', 'bahagian_lembu')->update(['sold' => 69]);
    $this->postJson('/api/bookings', bookingInput())->assertStatus(409)->assertJsonPath('error.code', 'QUOTA_EXCEEDED');

    Programme::query()->update(['closes_at' => now()->subDay()]);
    $this->postJson('/api/bookings', bookingInput(['quantity' => 1, 'participants' => ['Ahmad bin Ali']]))->assertStatus(409)->assertJsonPath('error.code', 'PROGRAMME_CLOSED');
});

it('credits active agents only and needs 7 names for a whole cow', function () {
    makeAgent('KGS01');
    makeAgent('NGO05', 'digantung');
    $this->postJson('/api/bookings', bookingInput(['referral_code' => 'kgs01']))->assertCreated();
    $this->postJson('/api/bookings', bookingInput(['referral_code' => 'NGO05']))->assertCreated();
    expect(Booking::query()->orderBy('ref')->pluck('source', 'ref')->all())->toBe(['KK27-0001' => 'rujukan_agen', 'KK27-0002' => 'carian_terus'])
        ->and(Booking::query()->find('KK27-0001')->agent_code)->toBe('KGS01');

    $seven = ['Nama Satu', 'Nama Dua', 'Nama Tiga', 'Nama Empat', 'Nama Lima', 'Nama Enam', 'Nama Tujuh'];
    $this->postJson('/api/bookings', bookingInput(['package_type' => 'seekor_lembu', 'quantity' => 1, 'participants' => $seven]))->assertCreated();
    expect(Booking::query()->find('KK27-0003')->amount_sen)->toBe(520000);
});

it('expires unpaid bookings and releases the quota', function () {
    $this->postJson('/api/bookings', bookingInput())->assertCreated();
    $this->travel(49)->hours();
    $this->artisan('bookings:expire')->assertSuccessful();

    expect(Booking::query()->value('status'))->toBe('tamat_tempoh')
        ->and(Package::query()->where('type', 'bahagian_lembu')->value('held'))->toBe(0)
        ->and(Payment::query()->value('status'))->toBe('tamat');
});

it('serves the public settings', function () {
    $this->getJson('/api/settings/public')->assertOk()->assertJsonPath('data.organiser.name', 'Cahaya Care Global')->assertJsonPath('data.link_validity_hours', 48);
});
