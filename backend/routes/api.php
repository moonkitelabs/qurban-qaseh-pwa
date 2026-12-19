<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CustomerAuthController;
use App\Http\Controllers\Api\DemoController;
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
