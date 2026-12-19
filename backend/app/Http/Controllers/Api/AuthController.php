<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Agent;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;

class AuthController extends Controller
{
    /** POST /auth/login (admin, penganjur, agen, pelaksana). */
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:200'],
            'totp' => ['nullable', 'string', 'max:10'],
        ]);

        /** @var User|null $user */
        $user = User::query()->where('email', mb_strtolower(trim($data['email'])))->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ApiException::unauthenticated('E-mel atau kata laluan tidak betul.');
        }
        if (! $user->is_active) {
            throw ApiException::forbidden('Akaun ini telah dinyahaktifkan.');
        }
        if ($user->role === 'admin') {
            $this->checkTotp($user, $data['totp'] ?? null);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        return ApiResponse::ok(self::loginResult($user));
    }

    /** POST /auth/logout (staff and customers): revoke this token. */
    public function logout(Request $request): Response
    {
        $request->user()?->currentAccessToken()?->delete();

        return ApiResponse::noContent();
    }

    /** `StaffLoginResult` with a new token; subject is the agent code or implementer id. */
    public static function loginResult(User $user): array
    {
        $subject = match ($user->role) {
            'agen' => Agent::query()->whereKey($user->agent_id)->value('code'),
            'pelaksana' => $user->implementer_id,
            default => null,
        };

        return [
            'token' => $user->createToken('staff', [$user->role])->plainTextToken,
            'role' => $user->role,
            'subject_id' => $subject,
            'name' => $user->name,
        ];
    }

    private function checkTotp(User $user, ?string $code): void
    {
        $enrolled = $user->totp_secret && $user->totp_confirmed_at;
        if (! $enrolled) {
            if (config('korban.admin_totp_required')) {
                throw ApiException::forbidden('Pengesahan dua langkah belum disediakan untuk akaun ini. Hubungi pentadbir sistem.');
            }

            return;
        }
        if ($code === null || $code === '') {
            throw ApiException::validation(['totp' => 'Masukkan kod pengesahan dua langkah.']);
        }
        if (! (new Google2FA)->verifyKey((string) $user->totp_secret, preg_replace('/\D/', '', $code) ?? '', 1)) {
            throw ApiException::validation(['totp' => 'Kod pengesahan dua langkah tidak betul.']);
        }
    }
}
