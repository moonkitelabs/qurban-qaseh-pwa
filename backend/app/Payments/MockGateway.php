<?php

namespace App\Payments;

use App\Models\Booking;
use App\Models\Payment;
use Illuminate\Http\Request;

/**
 * Local and staging gateway. The customer "pays" on the front end's /bayar/{ref} page, which calls
 * POST /gateway/mock/bills/{ref}/simulate; that posts a signed webhook to this API, exactly like a
 * real gateway would. The browser never confirms a payment itself.
 */
class MockGateway implements PaymentGateway
{
    public function name(): string
    {
        return 'mock';
    }

    public function createBill(Booking $booking, string $method): array
    {
        return ['MB-'.$booking->ref.'-'.strtoupper(bin2hex(random_bytes(3))), "/bayar/{$booking->ref}"];
    }

    public static function sign(string $body): string
    {
        return hash_hmac('sha256', $body, (string) config('services.payments.webhook_secret'));
    }

    public function parseWebhook(Request $request): ?GatewayEvent
    {
        $body = $request->getContent();
        if (! hash_equals(self::sign($body), (string) $request->header('X-Mock-Signature'))) {
            return null;
        }
        $d = json_decode($body, true);
        if (! is_array($d)) {
            return null;
        }

        return new GatewayEvent(
            eventId: (string) $d['event_id'],
            bookingRef: (string) $d['ref'],
            outcome: (string) $d['outcome'],
            amountSen: (int) $d['amount_sen'],
            method: (string) $d['method'],
            bank: $d['bank'] ?? null,
            gatewayRef: $d['gateway_ref'] ?? null,
            raw: $d,
        );
    }

    /** The mock has no remote state: the last webhook is the truth, so pending bills stay pending. */
    public function fetchStatus(string $gatewayBillId): ?GatewayEvent
    {
        $p = Payment::query()->where('gateway_bill_id', $gatewayBillId)->first();
        if (! $p) {
            return null;
        }

        return new GatewayEvent('poll-'.$p->id.'-'.now()->timestamp, $p->booking_ref, $p->status === 'berjaya' ? 'berjaya' : 'dicipta', $p->amount_sen, $p->method, $p->bank, $p->gateway_ref);
    }
}
