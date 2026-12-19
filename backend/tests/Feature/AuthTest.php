<?php

use App\Mail\OtpMail;
use App\Models\Agent;
use App\Models\Customer;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Route;
use PragmaRX\Google2FA\Google2FA;

function makeAgent(string $code = 'KGS01'): Agent
{
    return Agent::query()->create([
        'code' => $code, 'org_type' => 'koperasi', 'org_name' => 'Koperasi Ujian', 'registration_no' => 'X1', 'state' => 'Selangor',
        'est_members' => 100, 'contact_name' => 'Puan Ujian', 'contact_position' => 'Setiausaha', 'contact_phone' => '0123456789',
        'contact_email' => 'ujian@example.com', 'bank_name' => 'Maybank', 'bank_account' => '123456789012', 'bank_account_last4' => '9012',
        'bank_account_holder' => 'Koperasi Ujian', 'status' => 'aktif', 'applied_at' => now(),
    ]);
}

beforeEach(function () {
    Route::middleware(['api', 'auth:sanctum', 'role:admin'])->prefix('api')->get('/_t/admin-only', fn () => ['data' => 'ok']);
    Route::middleware(['api', 'auth:sanctum', 'role:pelanggan'])->prefix('api')->get('/_t/me', fn () => ['data' => auth()->user()->email]);
});

it('logs staff in and returns the contract shape', function () {
    $agent = makeAgent();
    User::factory()->role('agen')->create(['email' => 'ejen@example.com', 'name' => 'Puan Ujian', 'agent_id' => $agent->id]);

    $res = $this->postJson('/api/auth/login', ['email' => 'EJEN@example.com', 'password' => 'password'])->assertOk();
    expect($res->json('data'))->toMatchArray(['role' => 'agen', 'subject_id' => 'KGS01', 'name' => 'Puan Ujian'])
        ->and($res->json('data.token'))->toBeString();
});

it('refuses wrong passwords and deactivated accounts', function () {
    User::factory()->create(['email' => 'a@example.com']);
    User::factory()->create(['email' => 'b@example.com', 'is_active' => false]);

    $this->postJson('/api/auth/login', ['email' => 'a@example.com', 'password' => 'nope'])
        ->assertStatus(401)->assertJsonPath('error.message', 'E-mel atau kata laluan tidak betul.');
    $this->postJson('/api/auth/login', ['email' => 'b@example.com', 'password' => 'password'])
        ->assertStatus(403)->assertJsonPath('error.code', 'FORBIDDEN');
});

it('requires the TOTP code from an enrolled admin', function () {
    $g = new Google2FA;
    $secret = $g->generateSecretKey(32);
    $admin = User::factory()->role('admin')->create(['email' => 'admin@example.com']);
    $admin->forceFill(['totp_secret' => $secret, 'totp_confirmed_at' => now()])->save();

    $this->postJson('/api/auth/login', ['email' => 'admin@example.com', 'password' => 'password'])
        ->assertStatus(422)->assertJsonPath('error.fields.totp', 'Masukkan kod pengesahan dua langkah.');
    $this->postJson('/api/auth/login', ['email' => 'admin@example.com', 'password' => 'password', 'totp' => '000000'])->assertStatus(422);
    $this->postJson('/api/auth/login', ['email' => 'admin@example.com', 'password' => 'password', 'totp' => $g->getCurrentOtp($secret)])->assertOk();
});

it('enforces roles and revokes access on logout and deactivation', function () {
    $admin = User::factory()->role('admin')->create(['email' => 'admin@example.com']);
    $penganjur = User::factory()->role('penganjur')->create(['email' => 'p@example.com']);
    $tAdmin = $this->postJson('/api/auth/login', ['email' => 'admin@example.com', 'password' => 'password'])->json('data.token');
    $tPgj = $this->postJson('/api/auth/login', ['email' => 'p@example.com', 'password' => 'password'])->json('data.token');

    $this->withToken($tPgj)->getJson('/api/_t/admin-only')->assertStatus(403);
    app('auth')->forgetGuards();
    $this->withToken($tAdmin)->getJson('/api/_t/admin-only')->assertOk();

    $this->withToken($tAdmin)->postJson('/api/auth/logout')->assertNoContent();
    app('auth')->forgetGuards();
    $this->withToken($tAdmin)->getJson('/api/_t/admin-only')->assertStatus(401);

    $penganjur->update(['is_active' => false]);
    app('auth')->forgetGuards();
    $this->withToken($tPgj)->getJson('/api/_t/admin-only')->assertStatus(401);
    expect($admin->tokens()->count())->toBe(0);
});

it('signs customers in by email OTP without revealing whether they have bookings', function () {
    Mail::fake();
    Customer::query()->create(['email' => 'siti@example.com', 'name' => 'Siti Aminah', 'phone' => '+60123456789']);

    $this->postJson('/api/customers/otp', ['email' => 'nobody@example.com'])->assertOk()->assertJsonPath('data.sent', true);
    $this->postJson('/api/customers/otp', ['email' => 'Siti@Example.com'])->assertOk()->assertJsonPath('data.sent', true);
    Mail::assertQueued(OtpMail::class, 2);

    $this->postJson('/api/customers/otp/verify', ['email' => 'siti@example.com', 'code' => '000000'])
        ->assertStatus(422)->assertJsonPath('error.code', 'OTP_INVALID');
    $res = $this->postJson('/api/customers/otp/verify', ['email' => 'siti@example.com', 'code' => '123456'])->assertOk();
    expect($res->json('data'))->toMatchArray(['email' => 'siti@example.com', 'name' => 'Siti Aminah']);
    $this->withToken($res->json('data.token'))->getJson('/api/_t/me')->assertOk()->assertJsonPath('data', 'siti@example.com');

    // used code cannot be reused
    $this->postJson('/api/customers/otp/verify', ['email' => 'siti@example.com', 'code' => '123456'])
        ->assertStatus(422)->assertJsonPath('error.code', 'OTP_EXPIRED');
    // an email without bookings still signs in, with name null
    $this->postJson('/api/customers/otp/verify', ['email' => 'nobody@example.com', 'code' => '123456'])->assertOk()->assertJsonPath('data.name', null);
});

it('expires codes after 10 minutes and locks out after 5 failures', function () {
    Mail::fake();
    $this->postJson('/api/customers/otp', ['email' => 'x@example.com']);
    $this->travel(11)->minutes();
    $this->postJson('/api/customers/otp/verify', ['email' => 'x@example.com', 'code' => '123456'])->assertJsonPath('error.code', 'OTP_EXPIRED');

    $this->postJson('/api/customers/otp', ['email' => 'x@example.com']);
    foreach (range(1, 4) as $_) {
        $this->postJson('/api/customers/otp/verify', ['email' => 'x@example.com', 'code' => '999999'])->assertJsonPath('error.code', 'OTP_INVALID');
    }
    $this->postJson('/api/customers/otp/verify', ['email' => 'x@example.com', 'code' => '999999'])
        ->assertStatus(429)->assertJsonPath('error.code', 'LOCKED_OUT');
    $this->postJson('/api/customers/otp/verify', ['email' => 'x@example.com', 'code' => '123456'])->assertStatus(429);
    $this->travel(16)->minutes();
    $this->postJson('/api/customers/otp', ['email' => 'x@example.com'])->assertOk();
    $this->postJson('/api/customers/otp/verify', ['email' => 'x@example.com', 'code' => '123456'])->assertOk();
});

it('offers demo personas only when demo endpoints are on', function () {
    $agent = makeAgent('MAF03');
    User::factory()->role('agen')->create(['agent_id' => $agent->id, 'name' => 'Ustaz Haslan']);
    $this->postJson('/api/demo/login', ['persona' => 'agen-maf03'])->assertOk()->assertJsonPath('data.subject_id', 'MAF03');
    $this->postJson('/api/demo/login', ['persona' => 'pelanggan-siti'])->assertOk()->assertJsonPath('data.role', 'pelanggan');

    config(['korban.demo' => false]);
    $this->postJson('/api/demo/login', ['persona' => 'admin'])->assertStatus(404);
});
