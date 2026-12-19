<?php

namespace App\Payments;

use App\Models\Booking;
use Illuminate\Http\Request;

/**
 * One payment gateway (MockGateway now; ToyyibPay or Billplz once the client chooses).
 * Payment is confirmed only by a verified webhook or by reconciliation, never by the browser.
 */
interface PaymentGateway
{
    public function name(): string;

    /** Create a bill and return [gatewayBillId, paymentUrl] where the customer pays. */
    public function createBill(Booking $booking, string $method): array;

    /** Verify a webhook request; return the normalised event or null when the signature is bad. */
    public function parseWebhook(Request $request): ?GatewayEvent;

    /** Ask the gateway for a bill's state (reconciliation). */
    public function fetchStatus(string $gatewayBillId): ?GatewayEvent;
}
