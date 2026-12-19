<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use App\Models\CustomerSession;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * `role:admin,penganjur` after `auth:sanctum`. The token's holder decides access, not the URL
 * (docs/api-contract.md §1, Auth). Deactivated users lose access at once.
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        /** @var mixed $holder */
        $holder = $request->user();
        $role = match (true) {
            $holder instanceof User => $holder->is_active ? $holder->role : null,
            $holder instanceof CustomerSession => 'pelanggan',
            default => null,
        };
        if ($holder instanceof User && ! $holder->is_active) {
            $holder->currentAccessToken()->delete();
            throw ApiException::unauthenticated();
        }
        if ($role === null || ! in_array($role, $roles, true)) {
            throw ApiException::forbidden();
        }

        return $next($request);
    }
}
