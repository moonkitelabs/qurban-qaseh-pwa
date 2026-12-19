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
use Illuminate\Support\Facades\Artisan;

/** Staging only (DEMO_ENDPOINTS=true, never in production): sign in as a persona; restore the demo data. */
class DemoController extends Controller
{
    public const CUSTOMER_EMAIL = 'siti.aminah@gmail.com';

    /** POST /demo/login */
    public function login(Request $request): JsonResponse
    {
        $this->ensureEnabled();
        $persona = (string) $request->validate(['persona' => ['required', 'string']])['persona'];

        if ($persona === 'pelanggan-siti') {
            $r = CustomerAuthController::customerLogin(self::CUSTOMER_EMAIL);

            return ApiResponse::ok(['token' => $r['token'], 'role' => 'pelanggan', 'subject_id' => self::CUSTOMER_EMAIL, 'name' => $r['name'] ?? 'Siti Aminah binti Omar']);
        }

        $user = match ($persona) {
            'admin' => User::query()->where('role', 'admin')->where('is_active', true)->orderBy('created_at')->first(),
            'penganjur' => User::query()->where('role', 'penganjur')->where('is_active', true)->orderBy('created_at')->first(),
            'agen-kgs01', 'agen-maf03' => User::query()->where('role', 'agen')
                ->where('agent_id', Agent::query()->where('code', strtoupper(substr($persona, 5)))->value('id'))->first(),
            'pelaksana-td' => User::query()->where('role', 'pelaksana')->where('implementer_id', 'imp-td')->first(),
            default => throw ApiException::validation(['persona' => 'Persona tidak dikenali.']),
        };
        if (! $user) {
            throw ApiException::notFound('Persona ini tiada dalam data demo. Jalankan semula data demo.');
        }

        return ApiResponse::ok(AuthController::loginResult($user));
    }

    /** POST /demo/reset: re-seed the demo data. */
    public function reset(): Response
    {
        $this->ensureEnabled();
        Artisan::call('migrate:fresh', ['--force' => true, '--seed' => true, '--seeder' => 'Database\\Seeders\\DemoSeeder']);

        return ApiResponse::noContent();
    }

    private function ensureEnabled(): void
    {
        if (! config('korban.demo')) {
            throw ApiException::notFound();
        }
    }
}
