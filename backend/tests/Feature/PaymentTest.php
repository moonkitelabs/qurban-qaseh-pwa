<?php

use App\Mail\BookingMail;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\Commission;
use App\Models\CustomerSavedName;
use App\Models\Package;
use App\Models\RetiredTag;
use App\Models\StatusEvent;
use App\Models\WebhookEvent;
use App\Payments\MockGateway;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    makeProgramme();
});

function shares(string $ref): array
{
    return BookingParticipant::query()->where('booking_ref', $ref)->orderBy('position')->with('animal')->get()
        ->map(fn ($p) => $p->animal?->tag.'#'.$p->share_no)->all();
}

it('confirms payment, allocates shares, records commission and sends the emails', function () {
    makeAgent('KGS01');
    $ref = bookAndPay($this, ['referral_code' => 'KGS01']);

    $b = Booking::query()->findOrFail($ref);
    expect($b->status)->toBe('dibayar')->and($b->fpx_bank)->toBe('Maybank2u')
        ->and(shares($ref))->toBe(['C-001#1', 'C-001#2'])
        ->and(Package::query()->where('type', 'bahagian_lembu')->first()->only(['sold', 'held']))->toBe(['sold' => 2, 'held' => 0])
        ->and(Commission::query()->first()->only(['amount_sen', 'rate_bp', 'status']))->toBe(['amount_sen' => 7600, 'rate_bp' => 500, 'status' => 'terkumpul'])
        ->and(StatusEvent::query()->where('subject_id', $ref)->pluck('status')->all())->toBe(['menunggu_bayaran', 'dibayar', 'diagih'])
        ->and(CustomerSavedName::query()->pluck('name')->all())->toBe(['Ahmad bin Ali', 'Aminah binti Abu']);
    Mail::assertQueued(BookingMail::class, fn (BookingMail $m) => $m->template === 'resit' && $m->subjectLine === "Resit {$ref} · Korban Chad 2027");
    Mail::assertQueued(BookingMail::class, fn (BookingMail $m) => $m->template === 'diagih' && $m->data['rows'][1] === ['Bahagian', '1 dan 2 daripada 7']);

    $this->getJson("/api/bookings/{$ref}/payment-result?t={$b->token}")->assertOk()
        ->assertJsonPath('data.status', 'dibayar')->assertJsonPath('data.status_path', "/s/{$ref}-{$b->token}")->assertJsonPath('data.bank', 'Maybank2u');
    $this->getJson("/api/bookings/{$ref}/payment-result?t=wrong1")->assertStatus(404);
});

it('fills the oldest cow to 7, opens new cows, and gives a whole cow its own animal', function () {
    bookAndPay($this, ['quantity' => 5, 'participants' => names(5, 'A')]);
    $second = bookAndPay($this, ['quantity' => 4, 'participants' => names(4, 'B')]);
    expect(shares($second))->toBe(['C-001#6', 'C-001#7', 'C-002#1', 'C-002#2'])
        ->and(Animal::query()->where('tag', 'C-001')->value('status'))->toBe('penuh');

    $cow = bookAndPay($this, ['package_type' => 'seekor_lembu', 'quantity' => 1, 'participants' => names(7, 'C')]);
    expect(shares($cow))->toBe(['C-003#1', 'C-003#2', 'C-003#3', 'C-003#4', 'C-003#5', 'C-003#6', 'C-003#7']);
});

it('reuses the lowest free share number and never reissues a retired tag', function () {
    $first = bookAndPay($this, ['quantity' => 3, 'participants' => names(3, 'A')]);
    // A refund or a move leaves a gap at share 2.
    BookingParticipant::query()->where('booking_ref', $first)->where('position', 1)->update(['animal_id' => null, 'share_no' => null]);
    Animal::query()->where('tag', 'C-001')->decrement('shares_filled');

    $next = bookAndPay($this, ['quantity' => 2, 'participants' => names(2, 'B')]);
    expect(shares($next))->toBe(['C-001#2', 'C-001#4']);

    RetiredTag::query()->create(['programme_id' => Animal::query()->value('programme_id'), 'tag' => 'C-007']);
    $cow = bookAndPay($this, ['package_type' => 'seekor_lembu', 'quantity' => 1, 'participants' => names(7, 'C')]);
    expect(shares($cow)[0])->toBe('C-008#1');
});

it('refuses a share given twice at the database level', function () {
    $ref = bookAndPay($this, ['quantity' => 1, 'participants' => ['Ahmad bin Ali']]);
    $animalId = BookingParticipant::query()->where('booking_ref', $ref)->value('animal_id');
    $other = bookAndPay($this, ['quantity' => 1, 'participants' => ['Aminah binti Abu']]);

    expect(fn () => BookingParticipant::query()->where('booking_ref', $other)->update(['animal_id' => $animalId, 'share_no' => 1]))
        ->toThrow(UniqueConstraintViolationException::class);
});

it('processes a replayed webhook once and rejects a bad signature', function () {
    $ref = $this->postJson('/api/bookings', bookingInput())->json('data.ref');
    $body = json_encode(['event_id' => 'evt-1', 'ref' => $ref, 'outcome' => 'berjaya', 'amount_sen' => 152000, 'method' => 'FPX', 'bank' => 'CIMB Clicks', 'gateway_ref' => 'GW1']);

    $post = fn (string $sig) => $this->call('POST', '/api/webhooks/payments/mock', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_MOCK_SIGNATURE' => $sig], $body);
    $post('bad')->assertStatus(403);
    expect(Booking::query()->value('status'))->toBe('menunggu_bayaran');

    $post(MockGateway::sign($body))->assertOk();
    $post(MockGateway::sign($body))->assertOk();
    expect(Booking::query()->value('status'))->toBe('dibayar')
        ->and(WebhookEvent::query()->where('signature_valid', true)->count())->toBe(1)
        ->and(Package::query()->where('type', 'bahagian_lembu')->value('sold'))->toBe(2)
        ->and(BookingParticipant::query()->whereNotNull('animal_id')->count())->toBe(2);
    $this->postJson('/api/webhooks/payments/billplz', [])->assertStatus(404);
});

it('ignores a webhook whose amount does not match the booking', function () {
    $ref = $this->postJson('/api/bookings', bookingInput())->json('data.ref');
    $body = json_encode(['event_id' => 'evt-2', 'ref' => $ref, 'outcome' => 'berjaya', 'amount_sen' => 100, 'method' => 'FPX']);
    $this->call('POST', '/api/webhooks/payments/mock', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_MOCK_SIGNATURE' => MockGateway::sign($body)], $body)->assertOk();
    expect(Booking::query()->value('status'))->toBe('menunggu_bayaran');
});

it('releases the hold on failure and holds again on retry', function () {
    $ref = bookAndPay($this, [], 'gagal');
    $b = Booking::query()->findOrFail($ref);
    expect($b->status)->toBe('gagal')->and(Package::query()->where('type', 'bahagian_lembu')->value('held'))->toBe(0);

    $this->postJson("/api/bookings/{$ref}/retry-payment", ['token' => $b->token, 'payment_method' => 'DuitNow QR'])->assertOk()
        ->assertJsonPath('data.payment_url', "/bayar/{$ref}");
    expect(Booking::query()->value('status'))->toBe('menunggu_bayaran')
        ->and(Package::query()->where('type', 'bahagian_lembu')->value('held'))->toBe(2);

    $this->postJson("/api/gateway/mock/bills/{$ref}/simulate", ['ref' => $ref, 'outcome' => 'berjaya', 'method' => 'DuitNow QR'])->assertOk();
    expect(Booking::query()->value('status'))->toBe('dibayar')->and(Booking::query()->value('payment_method'))->toBe('DuitNow QR');
    $this->postJson("/api/bookings/{$ref}/retry-payment", ['token' => $b->token, 'payment_method' => 'FPX'])->assertStatus(409);
});

it('refuses a retry after expiry and shows the mock bill', function () {
    $res = $this->postJson('/api/bookings', bookingInput())->json('data');
    $this->getJson("/api/gateway/mock/bills/{$res['ref']}")->assertOk()->assertJsonPath('data.amount_sen', 152000)->assertJsonPath('data.recipient_name', 'Cahaya Care Global');
    $this->travel(49)->hours();
    $this->postJson("/api/bookings/{$res['ref']}/retry-payment", ['token' => $res['token'], 'payment_method' => 'FPX'])
        ->assertStatus(409)->assertJsonPath('error.code', 'PAYMENT_EXPIRED');
});
