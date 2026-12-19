<?php

namespace App\Actions\Payments;

use App\Jobs\ProcessWebhookEvent;
use App\Models\WebhookEvent;
use App\Payments\PaymentGateway;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;

/**
 * POST /webhooks/payments/{gateway}: verify the signature, store the event once (unique event_id),
 * process it on the queue. A replayed event is acknowledged and not processed again.
 */
class IngestWebhook
{
    public function __construct(private PaymentGateway $gateway) {}

    /** @return array{0: bool, 1: WebhookEvent|null} [signature valid, stored event (null when a replay)] */
    public function handle(Request $request, bool $sync = false): array
    {
        $event = $this->gateway->parseWebhook($request);
        if (! $event) {
            WebhookEvent::query()->create([
                'gateway' => $this->gateway->name(), 'event_id' => 'invalid-'.bin2hex(random_bytes(8)),
                'payload' => ['body' => mb_substr($request->getContent(), 0, 5000)], 'signature_valid' => false,
            ]);

            return [false, null];
        }
        try {
            /** @var WebhookEvent $stored */
            $stored = WebhookEvent::query()->create([
                'gateway' => $this->gateway->name(), 'event_id' => $event->eventId, 'signature_valid' => true,
                'payload' => ['event' => (array) $event, 'raw' => $event->raw],
            ]);
        } catch (UniqueConstraintViolationException) {
            return [true, null];
        }
        $sync ? ProcessWebhookEvent::dispatchSync($stored->id) : ProcessWebhookEvent::dispatch($stored->id);

        return [true, $stored];
    }
}
