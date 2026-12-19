<?php

use App\Exceptions\ApiException;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Validator;

beforeEach(function () {
    Route::middleware('api')->prefix('api')->group(function () {
        Route::get('/_t/validation', fn () => Validator::make(['email' => 'x'], ['email' => 'required|email', 'name' => 'required'])->validate());
        Route::get('/_t/quota', fn () => throw ApiException::quotaExceeded());
        Route::get('/_t/locked', fn () => throw ApiException::lockedOut('2027-01-01T10:00:00+08:00'));
        Route::get('/_t/boom', fn () => throw new RuntimeException('secret detail'));
        Route::get('/_t/auth', fn () => 'ok')->middleware('auth:sanctum');
        Route::get('/pelaksana/_t/missing', fn () => throw ApiException::notFound());
    });
});

it('renders validation errors with snake_case fields and Malay messages', function () {
    $this->getJson('/api/_t/validation')
        ->assertStatus(422)
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonPath('error.message', 'Sila semak maklumat yang dimasukkan.')
        ->assertJsonPath('error.fields.email', 'E-mel mesti alamat e-mel yang sah.')
        ->assertJsonPath('error.fields.name', 'Nama diperlukan.');
});

it('renders domain errors with their status', function () {
    $this->getJson('/api/_t/quota')->assertStatus(409)->assertExactJson(['error' => ['code' => 'QUOTA_EXCEEDED', 'message' => 'Kuota pakej ini tidak mencukupi.']]);
    $this->getJson('/api/_t/locked')->assertStatus(429)->assertJsonPath('error.fields.until', '2027-01-01T10:00:00+08:00');
});

it('hides internal errors outside debug mode', function () {
    config(['app.debug' => false]);
    $this->getJson('/api/_t/boom')->assertStatus(500)->assertExactJson(['error' => ['code' => 'SERVER_ERROR', 'message' => 'Ralat pelayan. Sila cuba lagi.']]);
});

it('returns UNAUTHENTICATED without a token and NOT_FOUND for unknown paths', function () {
    $this->getJson('/api/_t/auth')->assertStatus(401)->assertJsonPath('error.code', 'UNAUTHENTICATED');
    $this->getJson('/api/nope')->assertStatus(404)->assertJsonPath('error.code', 'NOT_FOUND');
});

it('answers in English under /pelaksana', function () {
    $this->getJson('/api/pelaksana/_t/missing')->assertStatus(404)->assertJsonPath('error.message', 'Record not found.');
});
