<?php

use App\Http\Controllers\FileController;
use App\Http\Controllers\LocalUploadController;
use App\Http\Controllers\SetPasswordController;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Support\Facades\Route;

// API only. The site is the PWA on Vercel; the API lives under /api.
Route::get('/', fn () => response()->json(['name' => 'Korban Kasih API', 'docs' => '/docs']));

// One-time "set password" page linked from invite, ejen approval and reset emails (not part of the API contract).
Route::get('/kata-laluan', [SetPasswordController::class, 'show'])->middleware('throttle:login');
Route::post('/kata-laluan', [SetPasswordController::class, 'store'])->middleware('throttle:login')
    ->withoutMiddleware([ValidateCsrfToken::class]);

// Local stand-in for the pre-signed PUT a field upload gets from Spaces (see App\Actions\Field\FieldMedia).
Route::put('/uploads/media/{id}', LocalUploadController::class)->name('media.upload')->middleware('signed')
    ->withoutMiddleware([ValidateCsrfToken::class]);

// Applicant uploads before approval (signed, 30 days); see App\Services\Uploads.
Route::get('/files/applications/{id}', [FileController::class, 'application'])->name('files.application')->middleware('signed');
