<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\CustomerAuthController;
use App\Http\Controllers\Api\DemoController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProgrammeController;
use App\Http\Controllers\Api\SettingsController;
use Illuminate\Support\Facades\Route;

/*
| Every route here must be listed in docs/api-contract.md (tests/Feature/ContractRoutesTest.php).
| Paths are relative to /api. Roles: `role:` middleware after auth:sanctum.
*/

// --- Auth (§3.1, §3.2) ---
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/auth/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
Route::post('/customers/otp', [CustomerAuthController::class, 'requestOtp'])->middleware('throttle:otp');
Route::post('/customers/otp/verify', [CustomerAuthController::class, 'verify'])->middleware('throttle:otp-verify');

// --- Demo (§3.12, staging only) ---
Route::post('/demo/login', [DemoController::class, 'login']);
Route::post('/demo/reset', [DemoController::class, 'reset']);

// --- Public programmes, settings and booking (§3.3, §3.4) ---
Route::get('/programmes', [ProgrammeController::class, 'index']);
Route::get('/programmes/{slug}', [ProgrammeController::class, 'show']);
Route::get('/settings/public', [SettingsController::class, 'public']);
Route::post('/bookings', [BookingController::class, 'store'])->middleware('throttle:public-write');
Route::get('/bookings/{ref}/payment-result', [PaymentController::class, 'result']);
Route::post('/bookings/{ref}/retry-payment', [PaymentController::class, 'retry'])->middleware('throttle:public-write');
Route::get('/gateway/mock/bills/{ref}', [PaymentController::class, 'mockBill']);
Route::post('/gateway/mock/bills/{ref}/simulate', [PaymentController::class, 'simulate']);

// --- Webhooks (§3.13) ---
Route::post('/webhooks/payments/{gateway}', [PaymentController::class, 'webhook']);

// --- Penganjur (§3.8) ---
Route::middleware(['auth:sanctum', 'role:penganjur,admin'])->prefix('penganjur')->group(function () {
    Route::get('/programmes', [ProgrammeController::class, 'all']);
    Route::get('/programmes/{id}', [ProgrammeController::class, 'find']);
});
Route::middleware(['auth:sanctum', 'role:penganjur'])->prefix('penganjur')->group(function () {
    Route::post('/programmes', [ProgrammeController::class, 'store']);
    Route::put('/programmes/{id}', [ProgrammeController::class, 'update']);
    Route::post('/programmes/{id}/publish', [ProgrammeController::class, 'setStatus']);
    Route::post('/programmes/{id}/close', [ProgrammeController::class, 'setStatus']);
    Route::post('/programmes/{id}/status', [ProgrammeController::class, 'setStatus']);
});
