<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\OtpMail;
use App\Models\Customer;
use App\Models\CustomerSession;
use App\Services\OtpService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

/** "Tempahan saya": email OTP, then a `pelanggan` token for 30 days. No account, no password. */
class CustomerAuthController extends Controller
{
    public function __construct(private OtpService $otp) {}

    /** POST /customers/otp: always `{ sent: true }`, so it never reveals whether an email has bookings. */
    public function requestOtp(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:255']], ['email.email' => 'E-mel tidak sah']);
        $email = mb_strtolower(trim($data['email']));

        $code = $this->otp->issue('customer_login', $email);
        Mail::to($email)->queue(new OtpMail($code, 'customer_login'));

        return ApiResponse::ok(['sent' => true]);
    }

    /** POST /customers/otp/verify → `{ token, email, name | null }`. */
    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'code' => ['required', 'string', 'max:10'],
        ]);
        $email = mb_strtolower(trim($data['email']));
        $this->otp->verify('customer_login', $email, $data['code']);

        return ApiResponse::ok(self::customerLogin($email));
    }

    public static function customerLogin(string $email): array
    {
        /** @var CustomerSession $session */
        $session = CustomerSession::query()->firstOrCreate(['email' => $email]);
        $token = $session->createToken('pelanggan', ['pelanggan'], now()->addDays((int) config('korban.customer_token_days')));

        return [
            'token' => $token->plainTextToken,
            'email' => $email,
            'name' => Customer::query()->where('email', $email)->value('name'),
        ];
    }
}
