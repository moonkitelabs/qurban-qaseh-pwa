<?php

use App\Http\Controllers\SetPasswordController;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Support\Facades\Route;

// API only. The site is the PWA on Vercel; the API lives under /api.
Route::get('/', fn () => response()->json(['name' => 'Korban Kasih API', 'docs' => '/docs']));

// One-time "set password" page linked from invite, ejen approval and reset emails (not part of the API contract).
Route::get('/kata-laluan', [SetPasswordController::class, 'show'])->middleware('throttle:login');
Route::post('/kata-laluan', [SetPasswordController::class, 'store'])->middleware('throttle:login')
    ->withoutMiddleware([ValidateCsrfToken::class]);
