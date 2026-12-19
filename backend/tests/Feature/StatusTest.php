<?php

use App\Mail\BookingMail;
use App\Mail\OtpMail;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\StatusEvent;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    makeProgramme();
});

it('shows the status page by ref and token only', function () {
    $ref = bookAndPay($this);
    $b = Booking::query()->findOrFail($ref);

    $this->getJson("/api/status/{$ref}-{$b->token}")->assertOk()
        ->assertJsonPath('data.overall', 'diagih')
        ->assertJsonPath('data.booked_by_first_name', 'Siti Aminah')
        ->assertJsonPath('data.participants.0.animal_tag', 'C-001')
        ->assertJsonPath('data.timeline.1.done', true)
        ->assertJsonPath('data.certificates.0.available', false)
        ->assertJsonMissingPath('data.payer');
    $this->getJson("/api/status/{$ref}-zzzzzz")->assertStatus(404)->assertJsonPath('error.message', 'Pautan tidak sah.');
});

it('opens the certificate only after slaughter', function () {
    $ref = bookAndPay($this);
    $b = Booking::query()->findOrFail($ref);
    $this->getJson("/api/certificates/{$ref}/1?t={$b->token}")->assertStatus(409);

    Animal::query()->update(['status' => 'disembelih']);
    StatusEvent::query()->create(['subject_type' => 'animal', 'subject_id' => 'C-001', 'status' => 'disembelih', 'actor' => 'Pelaksana', 'at' => now()]);
    $this->getJson("/api/certificates/{$ref}/2?t={$b->token}")->assertOk()
        ->assertJsonPath('data.name', 'Aminah binti Abu')->assertJsonPath('data.share_no', 2)
        ->assertJsonPath('data.organiser_name', 'Cahaya Care Global');
    $this->getJson("/api/certificates/{$ref}/9?t={$b->token}")->assertStatus(404);
    $this->getJson("/api/certificates/{$ref}/1?t=wrong1")->assertStatus(404);
});

it('looks up a booking by email or phone and confirms with an OTP', function () {
    $ref = bookAndPay($this);
    $b = Booking::query()->findOrFail($ref);

    $this->postJson('/api/status/lookup', ['ref' => $ref, 'email_or_phone' => 'salah@contoh.my'])->assertStatus(404);
    $this->postJson('/api/status/lookup', ['ref' => strtolower($ref), 'email_or_phone' => '012-345 6789'])->assertOk()
        ->assertJsonPath('data.email_masked', 's***i@example.com');
    Mail::assertQueued(OtpMail::class);

    $this->postJson('/api/status/lookup/otp', ['ref' => $ref, 'code' => '000000'])->assertStatus(422)->assertJsonPath('error.code', 'OTP_INVALID');
    $this->postJson('/api/status/lookup/otp', ['ref' => $ref, 'code' => '123456'])->assertOk()
        ->assertJsonPath('data.status_path', "/s/{$ref}-{$b->token}");
});

it('resends the status link only to the booking email', function () {
    $ref = bookAndPay($this);
    $this->postJson('/api/status/resend-link', ['ref' => $ref, 'email' => 'lain@contoh.my'])->assertStatus(404);
    $this->postJson('/api/status/resend-link', ['ref' => $ref, 'email' => 'SITI@example.com'])->assertOk();
    Mail::assertQueued(BookingMail::class, fn (BookingMail $m) => $m->template === 'pautan');
});

it('lists my bookings, saved names and rebook for the verified email only', function () {
    $ref = bookAndPay($this);
    $this->getJson('/api/me/bookings')->assertStatus(401);

    $this->postJson('/api/customers/otp', ['email' => 'siti@example.com']);
    $token = $this->postJson('/api/customers/otp/verify', ['email' => 'siti@example.com', 'code' => '123456'])->json('data.token');
    $h = ['Authorization' => "Bearer {$token}"];

    $this->getJson('/api/me/bookings', $h)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.ref', $ref);
    $this->getJson("/api/me/bookings/{$ref}", $h)->assertOk()->assertJsonPath('data.ref', $ref);
    $this->getJson('/api/me/saved-names', $h)->assertOk()->assertJsonPath('data', ['Ahmad bin Ali', 'Aminah binti Abu']);
    $this->getJson("/api/me/bookings/{$ref}/rebook", $h)->assertOk()->assertJsonPath('data.programme_slug', 'chad-2027')->assertJsonPath('data.quantity', 2);
    $this->getJson('/api/me/bookings/KK27-9999', $h)->assertStatus(404);
});
