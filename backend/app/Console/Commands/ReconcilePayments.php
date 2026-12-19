<?php

namespace App\Console\Commands;

use App\Actions\Payments\ApplyGatewayEvent;
use App\Models\Payment;
use App\Payments\PaymentGateway;
use Illuminate\Console\Command;

/** Every 10 minutes: ask the gateway about bills still pending, in case a webhook was lost. */
class ReconcilePayments extends Command
{
    protected $signature = 'payments:reconcile';

    protected $description = 'Reconcile pending payments with the gateway';

    public function handle(PaymentGateway $gateway, ApplyGatewayEvent $apply): int
    {
        Payment::query()->where('status', 'dicipta')->where('created_at', '<', now()->subMinutes(10))
            ->where('created_at', '>', now()->subDays(3))->whereNotNull('gateway_bill_id')
            ->each(function (Payment $p) use ($gateway, $apply) {
                $event = $gateway->fetchStatus((string) $p->gateway_bill_id);
                if ($event && $event->outcome !== 'dicipta') {
                    $this->line("{$p->booking_ref}: ".$apply->handle($event));
                }
            });

        return self::SUCCESS;
    }
}
