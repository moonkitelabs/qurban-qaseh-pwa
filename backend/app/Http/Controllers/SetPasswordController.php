<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\StaffMailer;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;

/**
 * The page behind the "Tetapkan kata laluan" link in invite, approval and reset emails. Served by the API host
 * outside /api (the contract has no such endpoint); the one-time token is the protection, so no CSRF session.
 */
class SetPasswordController extends Controller
{
    public function show(Request $request): Response
    {
        return $this->page((string) $request->query('token'), (string) $request->query('email'));
    }

    public function store(Request $request): Response
    {
        $token = (string) $request->input('token');
        $email = (string) $request->input('email');
        $password = (string) $request->input('password');
        if (mb_strlen($password) < 10) {
            return $this->page($token, $email, 'Kata laluan mesti sekurang-kurangnya 10 aksara.', status: 422);
        }
        if ($password !== $request->input('password_confirmation')) {
            return $this->page($token, $email, 'Kata laluan tidak sepadan.', status: 422);
        }
        $status = Password::broker()->reset(
            ['email' => $email, 'token' => $token, 'password' => $password],
            function (User $user, string $password) {
                $user->forceFill(['password' => Hash::make($password)])->save();
                $user->tokens()->delete();
            },
        );
        if ($status !== Password::PASSWORD_RESET) {
            return $this->page($token, $email, 'Pautan tidak sah atau telah tamat tempoh. Minta pautan baharu daripada Platform Admin.', status: 422);
        }

        return $this->page($token, $email, done: true);
    }

    private function page(string $token, string $email, ?string $error = null, bool $done = false, int $status = 200): Response
    {
        $role = User::query()->where('email', $email)->value('role');

        return response()->view('auth.set-password', [
            'token' => $token, 'email' => $email, 'error' => $error, 'done' => $done,
            'loginUrl' => StaffMailer::portalUrl(is_string($role) ? $role : ''),
        ], $status)->header('X-Frame-Options', 'DENY')->header('Referrer-Policy', 'no-referrer');
    }
}
