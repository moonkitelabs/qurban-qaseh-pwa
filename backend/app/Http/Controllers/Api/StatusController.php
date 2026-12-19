<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Mail\OtpMail;
use App\Models\Booking;
use App\Models\StatusEvent;
use App\Presenters\StatusPresenter;
use App\Services\BookingMailer;
use App\Services\OtpService;
use App\Services\SettingsStore;
use App\Support\ApiResponse;
use App\Support\Files;
use App\Support\Text;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;

/** Status page, lookup and certificates: public, protected by the booking's random token (§3.5). */
class StatusController extends Controller
{
    /** GET /status/{ref}-{token} */
    public function show(string $ref, string $token): JsonResponse
    {
        return ApiResponse::ok(StatusPresenter::view($this->byToken($ref, $token, 'Pautan tidak sah.')));
    }

    /** POST /status/lookup { ref, email_or_phone } → OTP to the booking email. */
    public function lookup(Request $request, OtpService $otp): JsonResponse
    {
        $data = $request->validate(['ref' => ['required', 'string', 'max:20'], 'email_or_phone' => ['required', 'string', 'max:255']]);
        $b = Booking::query()->find(strtoupper(trim($data['ref'])));
        if (! $b || ! self::matches($b, $data['email_or_phone'])) {
            throw ApiException::notFound('Rujukan tempahan dan e-mel atau no. telefon tidak sepadan.');
        }
        $code = $otp->issue('status_lookup', $b->ref, $b->ref);
        Mail::to($b->payer_email)->queue(new OtpMail($code, 'status_lookup'));

        return ApiResponse::ok(['email_masked' => Files::maskEmail($b->payer_email)]);
    }

    /** POST /status/lookup/otp { ref, code } → { status_path } */
    public function lookupOtp(Request $request, OtpService $otp): JsonResponse
    {
        $data = $request->validate(['ref' => ['required', 'string', 'max:20'], 'code' => ['required', 'string', 'max:10']]);
        $ref = strtoupper(trim($data['ref']));
        $otp->verify('status_lookup', $ref, $data['code']);
        $b = Booking::query()->findOrFail($ref);

        return ApiResponse::ok(['status_path' => Text::statusPath($b->ref, $b->token)]);
    }

    /** POST /status/resend-link { ref, email } */
    public function resendLink(Request $request, BookingMailer $mailer): JsonResponse
    {
        $data = $request->validate(['ref' => ['required', 'string', 'max:20'], 'email' => ['required', 'string', 'max:255']]);
        $b = Booking::query()->find(strtoupper(trim($data['ref'])));
        if (! $b || mb_strtolower(trim($data['email'])) !== $b->payer_email) {
            throw ApiException::notFound('Rujukan tempahan dan e-mel tidak sepadan.');
        }
        $mailer->statusLink($b);

        return ApiResponse::ok(['email_masked' => Files::maskEmail($b->payer_email)]);
    }

    /** GET /certificates/{ref}/{n}?t={token} */
    public function certificate(Request $request, string $ref, int $n, SettingsStore $settings): JsonResponse
    {
        $b = $this->byToken($ref, (string) $request->query('t'), 'Pautan sijil tidak sah.');
        $view = StatusPresenter::view($b);
        $c = null;
        foreach ($view['certificates'] as $cert) {
            if ($cert['n'] === $n) {
                $c = $cert;
            }
        }
        if (! $c) {
            throw ApiException::notFound('Sijil tidak dijumpai.');
        }
        if (! $c['available']) {
            throw ApiException::conflict('Sijil akan tersedia selepas haiwan disembelih.');
        }
        $at = $c['animal_tag'] ? StatusEvent::query()->where('subject_type', 'animal')->where('subject_id', $c['animal_tag'])->where('status', 'disembelih')->min('at') : null;

        return ApiResponse::ok([
            'ref' => $b->ref, 'n' => $n, 'name' => $c['name'], 'animal_tag' => $c['animal_tag'], 'share_no' => $c['share_no'],
            'programme_title' => $view['programme']['title'], 'country' => $view['programme']['country'],
            'slaughter_date' => $at ? Carbon::parse($at)->toIso8601String() : null, 'booked_by_first_name' => $view['booked_by_first_name'],
            'status_path' => $view['status_path'], 'implementer_name' => $view['implementer_name'],
            'organiser_name' => $settings->get('organiser', 'name'),
        ]);
    }

    /** The booking matches when the email, or the phone (9+ digits), is the one used for it. */
    public static function matches(Booking $b, string $emailOrPhone): bool
    {
        $v = trim($emailOrPhone);
        if (str_contains($v, '@')) {
            return mb_strtolower($v) === $b->payer_email;
        }
        $digits = Text::localPhone($v);

        return strlen($digits) >= 9 && $digits === Text::localPhone($b->payer_phone);
    }

    private function byToken(string $ref, string $token, string $message): Booking
    {
        $b = Booking::query()->find(strtoupper($ref));
        if (! $b || $token === '' || ! hash_equals($b->token, mb_strtolower($token))) {
            throw ApiException::notFound($message);
        }

        return $b;
    }
}
