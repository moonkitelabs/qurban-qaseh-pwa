<?php

namespace App\Jobs;

use App\Actions\Payments\ApplyGatewayEvent;
use App\Models\WebhookEvent;
use App\Payments\GatewayEvent;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Throwable;

class ProcessWebhookEvent implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    public function __construct(public int $webhookEventId) {}

    /** @return list<int> */
    public function backoff(): array
    {
        return [10, 60, 300, 900];
    }

    public function handle(ApplyGatewayEvent $apply): void
    {
        $claimed = DB::transaction(function () {
            /** @var WebhookEvent|null $w */
            $w = WebhookEvent::query()->lockForUpdate()->find($this->webhookEventId);
            if (! $w || $w->processed_at !== null || ! $w->signature_valid) {
                return null;
            }

            return $w;
        });
        if (! $claimed) {
            return;
        }
        $e = $claimed->payload['event'] ?? [];
        try {
            $apply->handle(new GatewayEvent(
                (string) $e['eventId'], (string) $e['bookingRef'], (string) $e['outcome'], (int) $e['amountSen'],
                (string) $e['method'], $e['bank'] ?? null, $e['gatewayRef'] ?? null, (array) ($e['raw'] ?? []),
            ));
            $claimed->update(['processed_at' => now(), 'error' => null]);
        } catch (Throwable $ex) {
            $claimed->update(['error' => mb_substr($ex->getMessage(), 0, 1000)]);
            throw $ex;
        }
    }
}
