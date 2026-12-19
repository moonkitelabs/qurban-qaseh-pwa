<?php

namespace App\Payments;

/** A gateway notification, normalised. outcome: berjaya | gagal | dicipta (still pending). */
final class GatewayEvent
{
    public function __construct(
        public readonly string $eventId,
        public readonly string $bookingRef,
        public readonly string $outcome,
        public readonly int $amountSen,
        public readonly string $method,
        public readonly ?string $bank,
        public readonly ?string $gatewayRef,
        public readonly array $raw = [],
    ) {}
}
