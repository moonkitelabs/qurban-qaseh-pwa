<?php

namespace App\Http\Controllers\Api;

use App\Actions\Bookings\CreateBooking;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class BookingController extends Controller
{
    /** POST /bookings: no auth (guest checkout). */
    public function store(Request $request, CreateBooking $create): JsonResponse
    {
        // Abuse protection: rate limit (route), a honeypot and, when configured, Cloudflare Turnstile.
        if (trim((string) $request->input('website', '')) !== '') {
            throw ApiException::validation([], 'Tempahan tidak dapat diproses.');
        }
        $this->checkTurnstile($request);

        $request->validate([
            'programme_slug' => ['required', 'string', 'max:120'],
            'package_type' => ['required', 'in:bahagian_lembu,seekor_lembu,kambing'],
            'quantity' => ['required', 'integer', 'min:1', 'max:7'],
            'participants' => ['required', 'array', 'max:7'],
            'participants.*' => ['nullable', 'string', 'max:200'],
            'payer' => ['required', 'array'],
            'marketing_consent' => ['boolean'],
            'payment_method' => ['required', 'in:FPX,DuitNow QR'],
            'referral_code' => ['nullable', 'string', 'max:12'],
            'wakalah_accepted' => ['required', 'boolean'],
        ], ['package_type.in' => 'Pakej tidak sah.']);

        return ApiResponse::created($create->handle($request->all()));
    }

    private function checkTurnstile(Request $request): void
    {
        $secret = config('services.turnstile.secret');
        if (! $secret) {
            return;
        }
        $ok = Http::asForm()->timeout(5)->post('https://challenges.cloudflare.com/turnstile/v0/siteverify', [
            'secret' => $secret, 'response' => (string) $request->input('turnstile_token'), 'remoteip' => $request->ip(),
        ])->json('success');
        if ($ok !== true) {
            throw ApiException::validation(['turnstile_token' => 'Pengesahan keselamatan gagal. Sila cuba lagi.']);
        }
    }
}
