<?php

use App\Http\Controllers\Api\AdminAgentController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AgentController;
use App\Http\Controllers\Api\AnimalController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\ContentController;
use App\Http\Controllers\Api\CustomerAuthController;
use App\Http\Controllers\Api\DemoController;
use App\Http\Controllers\Api\FieldController;
use App\Http\Controllers\Api\MeController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PayoutController;
use App\Http\Controllers\Api\PenganjurController;
use App\Http\Controllers\Api\ProgrammeController;
use App\Http\Controllers\Api\ReferralController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\StatusController;
use App\Http\Controllers\Api\UploadController;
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

Route::middleware(['auth:sanctum', 'role:pelanggan'])->prefix('me')->group(function () {
    Route::get('/bookings', [MeController::class, 'bookings']);
    Route::get('/bookings/{ref}', [MeController::class, 'booking']);
    Route::get('/bookings/{ref}/rebook', [MeController::class, 'rebook']);
    Route::get('/saved-names', [MeController::class, 'savedNames']);
});

// --- Referrals and ejen pages (§3.3), application (§3.6) ---
Route::get('/referrals/{code}', [ReferralController::class, 'check'])->middleware('throttle:referrals');
Route::get('/agents/{code}/page', [ReferralController::class, 'page']);
Route::post('/agent-applications', [AgentController::class, 'apply'])->middleware('throttle:public-write');
Route::post('/applications/uploads', [UploadController::class, 'application'])->middleware('throttle:uploads');
Route::get('/organisation/profile', [ContentController::class, 'publicProfile']);

// --- Uploads (§3.8): staff for every purpose, ejen for agent_* only ---
Route::middleware(['auth:sanctum', 'role:admin,penganjur,agen', 'throttle:uploads'])->post('/uploads', [UploadController::class, 'store']);
Route::middleware(['auth:sanctum', 'role:agen,penganjur'])->get('/agen/closing-kit', [ContentController::class, 'closingKit']);

// --- Ejen portal (§3.7) ---
Route::middleware(['auth:sanctum', 'role:agen'])->prefix('agen')->group(function () {
    Route::get('/summary', [AgentController::class, 'summary']);
    Route::get('/links', [AgentController::class, 'links']);
    Route::get('/transactions', [AgentController::class, 'transactions']);
    Route::get('/payouts', [AgentController::class, 'payouts']);
    Route::get('/profile', [AgentController::class, 'profile']);
    Route::patch('/profile', [AgentController::class, 'updateProfile']);
    Route::get('/page', [AgentController::class, 'myPage']);
    Route::put('/page/draft', [AgentController::class, 'savePageDraft']);
    Route::delete('/page/draft', [AgentController::class, 'discardPageDraft']);
    Route::post('/page/submit', [AgentController::class, 'submitPage']);
    Route::post('/page/withdraw', [AgentController::class, 'withdrawPage']);
});

// --- Platform Admin: ejen (§3.9) ---
Route::middleware(['auth:sanctum', 'role:admin'])->prefix('admin')->group(function () {
    Route::get('/agent-applications', [AdminAgentController::class, 'applications']);
    Route::post('/agent-applications/{id}/approve', [AdminAgentController::class, 'approve']);
    Route::post('/agent-applications/{id}/reject', [AdminAgentController::class, 'reject']);
    Route::get('/agents', [AdminAgentController::class, 'index']);
    Route::get('/agents/{code}', [AdminAgentController::class, 'show']);
    Route::post('/agents/{code}/suspend', [AdminAgentController::class, 'suspend']);
    Route::post('/agents/{code}/reactivate', [AdminAgentController::class, 'reactivate']);
    Route::patch('/agents/{code}/rate', [AdminAgentController::class, 'rate']);
    Route::get('/agent-pages', [AdminAgentController::class, 'pages']);
    Route::get('/summary', [AdminController::class, 'summary']);
    Route::get('/users', [AdminController::class, 'users']);
    Route::post('/users', [AdminController::class, 'inviteUser']);
    Route::post('/users/{id}/activate', [AdminController::class, 'activate']);
    Route::post('/users/{id}/deactivate', [AdminController::class, 'deactivate']);
    Route::post('/users/{id}/reset', [AdminController::class, 'reset']);
    Route::get('/transactions', [AdminController::class, 'transactions']);
    Route::put('/commission-settings', [AdminController::class, 'updateCommissionSettings']);
    Route::get('/settings', [AdminController::class, 'settings']);
    Route::put('/settings/{group}', [AdminController::class, 'updateSettings']);
    Route::get('/audit-logs', [AdminController::class, 'auditLogs']);
    foreach (['approve', 'reject', 'takedown', 'restore'] as $action) {
        Route::post("/agent-pages/{code}/{$action}", [AdminAgentController::class, 'reviewPage'])->defaults('action', $action);
    }
});

// --- Pelaksana field app (§3.10) ---
Route::middleware(['auth:sanctum', 'role:pelaksana'])->prefix('pelaksana')->group(function () {
    Route::get('/animals', [FieldController::class, 'animals']);
    Route::get('/animals/{tag}', [FieldController::class, 'animal']);
    Route::patch('/animals/{tag}/status', [FieldController::class, 'status']);
    Route::post('/media/upload-url', [FieldController::class, 'uploadUrl'])->middleware('throttle:uploads');
    Route::post('/media/{id}/complete', [FieldController::class, 'complete']);
    Route::get('/media', [FieldController::class, 'myMedia']);
    Route::post('/reports', [FieldController::class, 'submitReport']);
    Route::get('/reports', [FieldController::class, 'reports']);
});

// --- Status page, lookup and certificates (§3.5) ---
Route::get('/status/{ref}-{token}', [StatusController::class, 'show'])->where(['ref' => 'KK\d{2}-\d{4}', 'token' => '[A-Za-z0-9]{6,10}']);
Route::post('/status/lookup', [StatusController::class, 'lookup'])->middleware('throttle:otp');
Route::post('/status/lookup/otp', [StatusController::class, 'lookupOtp'])->middleware('throttle:otp-verify');
Route::post('/status/resend-link', [StatusController::class, 'resendLink'])->middleware('throttle:otp');
Route::get('/certificates/{ref}/{n}', [StatusController::class, 'certificate'])->whereNumber('n');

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
    Route::get('/agents/performance', [AdminAgentController::class, 'performance']);
    Route::get('/programmes', [ProgrammeController::class, 'all']);
    Route::get('/programmes/{id}', [ProgrammeController::class, 'find']);
    Route::get('/summary', [PenganjurController::class, 'summary']);
    Route::get('/bookings', [PenganjurController::class, 'bookings']);
    Route::get('/bookings/{ref}', [PenganjurController::class, 'booking']);
    Route::get('/animals', [AnimalController::class, 'index']);
    Route::get('/animals/{tag}/lafaz', [AnimalController::class, 'lafaz']);
    Route::get('/payouts', [PayoutController::class, 'index']);
    Route::get('/implementers', [PenganjurController::class, 'implementers']);
    Route::get('/reports', [PenganjurController::class, 'reports']);
});
Route::middleware(['auth:sanctum', 'role:penganjur,admin,agen'])->prefix('penganjur')->group(function () {
    Route::get('/payouts/{id}/statement', [PayoutController::class, 'statement']);
});
Route::middleware(['auth:sanctum', 'role:admin'])->get('/admin/customers', [PenganjurController::class, 'customers']);
Route::middleware(['auth:sanctum', 'role:admin,penganjur'])->get('/admin/commission-settings', [AdminController::class, 'commissionSettings']);
Route::middleware(['auth:sanctum', 'role:penganjur'])->prefix('penganjur')->group(function () {
    Route::post('/programmes', [ProgrammeController::class, 'store']);
    Route::put('/programmes/{id}', [ProgrammeController::class, 'update']);
    Route::post('/programmes/{id}/publish', [ProgrammeController::class, 'setStatus']);
    Route::post('/programmes/{id}/close', [ProgrammeController::class, 'setStatus']);
    Route::post('/programmes/{id}/status', [ProgrammeController::class, 'setStatus']);
    Route::post('/bookings/{ref}/refund', [PenganjurController::class, 'refund']);
    Route::post('/bookings/{ref}/resend-email', [PenganjurController::class, 'resendEmail']);
    Route::get('/customers', [PenganjurController::class, 'customers']);
    Route::post('/animals', [AnimalController::class, 'store']);
    Route::patch('/animals/{tag}/status', [AnimalController::class, 'status']);
    Route::get('/animals/{tag}/allocation', [AnimalController::class, 'allocation']);
    Route::post('/animals/{tag}/empty', [AnimalController::class, 'empty']);
    Route::delete('/animals/{tag}', [AnimalController::class, 'destroy']);
    Route::post('/allocations/move', [AnimalController::class, 'move']);
    Route::post('/allocations/swap', [AnimalController::class, 'swap']);
    Route::post('/allocations/move-booking', [AnimalController::class, 'moveBooking']);
    Route::post('/payouts/generate', [PayoutController::class, 'generate']);
    Route::post('/payouts/{id}/record-payment', [PayoutController::class, 'record']);
    Route::post('/payouts/mark-all-paid', [PayoutController::class, 'markAllPaid']);
    Route::post('/implementers', [PenganjurController::class, 'inviteImplementer']);
    Route::put('/implementers/{id}/programmes', [PenganjurController::class, 'assignImplementer']);
    Route::post('/reports/{id}/review', [PenganjurController::class, 'reviewReport']);
    Route::get('/organisation/profile', [ContentController::class, 'profile']);
    Route::put('/organisation/profile', [ContentController::class, 'updateProfile']);
    Route::put('/closing-kit', [ContentController::class, 'updateClosingKit']);
});
