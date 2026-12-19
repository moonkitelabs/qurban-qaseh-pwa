<?php

namespace App\Http\Controllers\Api;

use App\Actions\Bookings\ExpireIfStale;
use App\Actions\Payments\IngestWebhook;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Package;
use App\Models\Payment;
use App\Models\StatusEvent;
use App\Payments\MockGateway;
use App\Payments\PaymentGateway;
use App\Services\SettingsStore;
use App\Support\ApiResponse;
use App\Support\Text;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PaymentController extends Controller
{
    public function __construct(private ExpireIfStale $expire, private PaymentGateway $gateway) {}

    /** GET /gateway/mock/bills/{ref}: the mock gateway's hosted bill page reads the bill. */
    public function mockBill(string $ref, SettingsStore $settings): JsonResponse
    {
        $this->ensureMock();
        $b = $this->expire->handle($this->booking($ref, 'Bil tidak dijumpai.'));
        $b->load('programme');

        return ApiResponse::ok([
            'ref' => $b->ref, 'amount_sen' => $b->amount_sen, 'method' => $b->payment_method,
            'recipient_name' => $settings->get('payment', 'recipient_name'), 'programme_title' => $b->programme->title,
            'expires_at' => $b->expires_at->toIso8601String(), 'status' => $b->status,
        ]);
    }

    /**
     * POST /gateway/mock/bills/{ref}/simulate: the mock bank or QR page's Berjaya/Gagal buttons.
     * Builds and signs a webhook exactly as a gateway would, and sends it through the webhook path.
     */
    public function simulate(Request $request, string $ref, IngestWebhook $ingest): JsonResponse
    {
        $this->ensureMock();
        $data = $request->validate([
            'outcome' => ['required', 'in:berjaya,gagal'],
            'method' => ['required', 'in:FPX,DuitNow QR'],
            'bank' => ['nullable', 'string', 'max:80'],
        ]);
        $b = $this->expire->handle($this->booking($ref, 'Bil tidak dijumpai.'));

        if ($b->status === 'menunggu_bayaran') {
            $body = (string) json_encode([
                'event_id' => 'mock-'.bin2hex(random_bytes(8)), 'ref' => $b->ref, 'outcome' => $data['outcome'],
                'amount_sen' => $b->amount_sen, 'method' => $data['method'], 'bank' => $data['method'] === 'FPX' ? ($data['bank'] ?? null) : null,
                'gateway_ref' => 'GW'.strtoupper(Text::token(10)),
            ]);
            $hook = Request::create('/api/webhooks/payments/mock', 'POST', server: ['CONTENT_TYPE' => 'application/json', 'HTTP_X_MOCK_SIGNATURE' => MockGateway::sign($body)], content: $body);
            $ingest->handle($hook, sync: true);
        }

        return ApiResponse::ok(['return_url' => "/bayar/{$b->ref}/keputusan?t={$b->token}"]);
    }

    /** POST /webhooks/payments/{gateway} */
    public function webhook(Request $request, string $gateway, IngestWebhook $ingest): JsonResponse
    {
        if ($gateway !== $this->gateway->name()) {
            throw ApiException::notFound();
        }
        [$valid] = $ingest->handle($request);
        if (! $valid) {
            return response()->json(['error' => ['code' => 'FORBIDDEN', 'message' => 'Invalid signature.']], 403);
        }

        return ApiResponse::ok(['received' => true]);
    }

    /** GET /bookings/{ref}/payment-result?t={token}: read-only, the token is the key. */
    public function result(Request $request, string $ref): JsonResponse
    {
        $b = $this->withToken($ref, (string) $request->query('t'));
        $b = $this->expire->handle($b);
        $b->load('programme');

        return ApiResponse::ok([
            'ref' => $b->ref, 'status' => $b->status, 'amount_sen' => $b->amount_sen, 'method' => $b->payment_method,
            'bank' => $b->fpx_bank, 'status_path' => $b->status === 'dibayar' ? Text::statusPath($b->ref, $b->token) : null,
            'programme_title' => $b->programme->title, 'receipt_email' => $b->payer_email, 'paid_at' => $b->paid_at?->toIso8601String(),
        ]);
    }

    /** POST /bookings/{ref}/retry-payment { token, payment_method } */
    public function retry(Request $request, string $ref): JsonResponse
    {
        $data = $request->validate(['token' => ['required', 'string'], 'payment_method' => ['required', 'in:FPX,DuitNow QR']]);
        $b = $this->expire->handle($this->withToken($ref, $data['token']));

        return ApiResponse::ok(DB::transaction(function () use ($b, $data) {
            /** @var Booking $b */
            $b = Booking::query()->lockForUpdate()->findOrFail($b->ref);
            if ($b->status === 'dibayar') {
                throw ApiException::conflict('Tempahan ini telah dibayar.');
            }
            if ($b->status === 'tamat_tempoh') {
                throw ApiException::paymentExpired('Pautan bayaran telah tamat tempoh. Sila buat tempahan baharu.');
            }
            if ($b->status !== 'menunggu_bayaran' && $b->status !== 'gagal') {
                throw ApiException::conflict();
            }
            if ($b->status === 'gagal') {
                /** @var Package $pk */
                $pk = Package::query()->where('programme_id', $b->programme_id)->where('type', $b->package_type)->lockForUpdate()->firstOrFail();
                if ($pk->quota - $pk->sold - $pk->held < $b->quantity) {
                    throw ApiException::quotaExceeded('Kuota pakej ini telah penuh.');
                }
                $pk->increment('held', $b->quantity);
            }
            $method = $data['payment_method'];
            $b->update(['status' => 'menunggu_bayaran', 'payment_method' => $method]);
            Payment::query()->where('booking_ref', $b->ref)->where('status', 'dicipta')->update(['status' => 'tamat']);
            [$billId, $url] = $this->gateway->createBill($b, $method);
            Payment::query()->create([
                'booking_ref' => $b->ref, 'gateway' => $this->gateway->name(), 'gateway_bill_id' => $billId, 'gateway_ref' => $billId,
                'method' => $method, 'amount_sen' => $b->amount_sen, 'status' => 'dicipta',
            ]);
            StatusEvent::query()->create(['subject_type' => 'booking', 'subject_id' => $b->ref, 'status' => 'menunggu_bayaran', 'actor' => $b->payer_name, 'note' => "Cuba semula · {$method}", 'at' => now()]);

            return ['ref' => $b->ref, 'token' => $b->token, 'payment_url' => $url, 'expires_at' => $b->expires_at->toIso8601String()];
        }));
    }

    private function booking(string $ref, string $message = 'Tempahan tidak dijumpai.'): Booking
    {
        $b = Booking::query()->find(strtoupper($ref));
        if (! $b) {
            throw ApiException::notFound($message);
        }

        return $b;
    }

    private function withToken(string $ref, string $token): Booking
    {
        $b = $this->booking($ref);
        if (! hash_equals($b->token, $token)) {
            throw ApiException::notFound('Tempahan tidak dijumpai.');
        }

        return $b;
    }

    private function ensureMock(): void
    {
        if ($this->gateway->name() !== 'mock') {
            throw ApiException::notFound();
        }
    }
}
