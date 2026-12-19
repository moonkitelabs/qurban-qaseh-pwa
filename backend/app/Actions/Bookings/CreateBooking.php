<?php

namespace App\Actions\Bookings;

use App\Exceptions\ApiException;
use App\Models\Agent;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Package;
use App\Models\Payment;
use App\Models\Programme;
use App\Models\StatusEvent;
use App\Payments\PaymentGateway;
use App\Presenters\ProgrammePresenter;
use App\Services\SettingsStore;
use App\Support\Sequence;
use App\Support\Text;
use Illuminate\Support\Facades\DB;

/**
 * POST /bookings (guest checkout; mock: createBooking). Price and quota come from the database,
 * never the request. Quota is held now and released on expiry or failure.
 */
class CreateBooking
{
    public function __construct(private SettingsStore $settings, private PaymentGateway $gateway) {}

    /** @return array{ref: string, token: string, payment_url: string, expires_at: string} */
    public function handle(array $in): array
    {
        $payer = $this->payer($in['payer'] ?? []);
        $type = (string) $in['package_type'];
        $method = (string) $in['payment_method'];
        $pay = $this->settings->group('payment');
        if (($method === 'FPX' && ! $pay['fpx_enabled']) || ($method === 'DuitNow QR' && ! $pay['duitnow_enabled'])) {
            throw ApiException::validation(['payment_method' => 'Kaedah bayaran tidak tersedia.'], 'Kaedah bayaran tidak tersedia.');
        }
        if (! ($in['wakalah_accepted'] ?? false)) {
            throw ApiException::validation(['wakalah_accepted' => 'Sila beri persetujuan wakalah.'], 'Sila beri persetujuan wakalah.');
        }
        $qty = $type === 'seekor_lembu' ? 1 : max(1, min($type === 'bahagian_lembu' ? 6 : 5, (int) $in['quantity']));
        $names = array_map(fn ($n) => Text::squish((string) $n), $in['participants'] ?? []);
        $expected = $type === 'seekor_lembu' ? 7 : $qty;
        $valid = count($names) === $expected && collect($names)->every(fn ($n) => mb_strlen($n) >= 3 && mb_strlen($n) <= 120);
        if (! $valid) {
            throw ApiException::validation(['participants' => 'Sila lengkapkan semua nama peserta (3–120 aksara).'], 'Sila lengkapkan semua nama peserta (3–120 aksara).');
        }

        return DB::transaction(function () use ($in, $payer, $type, $method, $qty, $names, $pay) {
            /** @var Programme|null $prg */
            $prg = Programme::query()->where('slug', $in['programme_slug'])->where('status', '!=', 'draf')->first();
            if (! $prg) {
                throw ApiException::notFound('Program tidak dijumpai.');
            }
            if (ProgrammePresenter::isClosed($prg)) {
                throw ApiException::programmeClosed('Tempahan untuk program ini telah ditutup.');
            }
            /** @var Package|null $pk */
            $pk = Package::query()->where('programme_id', $prg->id)->where('type', $type)->lockForUpdate()->first();
            if (! $pk) {
                throw ApiException::validation(['package_type' => 'Pakej ini tidak ditawarkan untuk program ini.'], 'Pakej tidak sah.');
            }
            if ($pk->quota - $pk->sold - $pk->held < $qty) {
                throw ApiException::quotaExceeded();
            }

            // Referral locked now: credited only to an agent that is active at this moment.
            $code = strtoupper(trim((string) ($in['referral_code'] ?? '')));
            // A page taken down (`diturunkan`) also stops the link crediting (§3.9).
            $agent = $code !== '' ? Agent::query()->where('code', $code)->where('status', 'aktif')
                ->whereDoesntHave('page', fn ($q) => $q->where('status', 'diturunkan'))->first() : null;

            $now = now();
            $customer = Customer::query()->where('email', $payer['email'])->lockForUpdate()->first();
            if (! $customer) {
                $customer = Customer::query()->create([
                    'email' => $payer['email'], 'name' => $payer['name'], 'phone' => $payer['phone'],
                    'marketing_consent' => (bool) ($in['marketing_consent'] ?? false), 'first_booking_at' => $now, 'last_booking_at' => $now,
                ]);
            } else {
                $customer->fill(['name' => $payer['name'], 'phone' => $payer['phone'], 'last_booking_at' => $now]);
                if ($in['marketing_consent'] ?? false) {
                    $customer->marketing_consent = true;
                }
                $customer->save();
            }

            $yy = $prg->slaughter_start ? $prg->slaughter_start->format('y') : $now->format('y');
            $ref = sprintf('KK%s-%04d', $yy, Sequence::next("booking-{$yy}"));
            $pk->increment('held', $qty);

            /** @var Booking $booking */
            $booking = Booking::query()->create([
                'ref' => $ref, 'token' => Text::token(6), 'customer_id' => $customer->id, 'programme_id' => $prg->id,
                'package_type' => $type, 'quantity' => $qty, 'amount_sen' => $pk->price_sen * $qty,
                'payer_name' => $payer['name'], 'payer_email' => $payer['email'], 'payer_phone' => $payer['phone'],
                'marketing_consent' => (bool) ($in['marketing_consent'] ?? false),
                'source' => $agent ? 'rujukan_agen' : 'carian_terus', 'agent_id' => $agent?->id, 'agent_code' => $agent?->code,
                'payment_method' => $method, 'status' => 'menunggu_bayaran', 'wakalah_accepted_at' => $now,
                'expires_at' => $now->copy()->addHours((int) $pay['link_validity_hours']),
            ]);
            foreach ($names as $i => $name) {
                $booking->participants()->create(['position' => $i, 'name' => $name]);
            }
            [$billId, $url] = $this->gateway->createBill($booking, $method);
            Payment::query()->create([
                'booking_ref' => $ref, 'gateway' => $this->gateway->name(), 'gateway_bill_id' => $billId, 'gateway_ref' => $billId,
                'method' => $method, 'amount_sen' => $booking->amount_sen, 'status' => 'dicipta',
            ]);
            StatusEvent::query()->create(['subject_type' => 'booking', 'subject_id' => $ref, 'status' => 'menunggu_bayaran', 'actor' => $payer['name'], 'at' => $now]);

            return ['ref' => $ref, 'token' => $booking->token, 'payment_url' => $url, 'expires_at' => $booking->expires_at->toIso8601String()];
        });
    }

    /** @return array{name: string, email: string, phone: string} */
    private function payer(array $p): array
    {
        $fields = [];
        $name = Text::squish((string) ($p['name'] ?? ''));
        $email = mb_strtolower(trim((string) ($p['email'] ?? '')));
        if (mb_strlen($name) < 3) {
            $fields['name'] = 'Masukkan nama penuh';
        }
        if (! preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/', $email)) {
            $fields['email'] = 'E-mel tidak sah';
        } elseif (mb_strtolower(trim((string) ($p['email_confirmation'] ?? ''))) !== $email) {
            $fields['email_confirmation'] = 'E-mel tidak sepadan';
        }
        if (! Text::phoneValid((string) ($p['phone'] ?? ''))) {
            $fields['phone'] = 'No. telefon tidak sah';
        }
        if ($fields !== []) {
            throw ApiException::validation($fields, 'Sila semak maklumat pembayar.');
        }

        return ['name' => $name, 'email' => $email, 'phone' => Text::intlPhone((string) $p['phone'])];
    }
}
