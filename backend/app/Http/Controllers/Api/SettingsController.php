<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\SettingsStore;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class SettingsController extends Controller
{
    public function __construct(private SettingsStore $settings) {}

    /** GET /settings/public: no auth; the public site and receipts. */
    public function public(): JsonResponse
    {
        return ApiResponse::ok($this->settings->public())->header('Cache-Control', 'public, max-age=60');
    }
}
