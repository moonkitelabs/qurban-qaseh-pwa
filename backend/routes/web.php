<?php

use Illuminate\Support\Facades\Route;

// API only. The site is the PWA on Vercel; the API lives under /api.
Route::get('/', fn () => response()->json(['name' => 'Korban Kasih API', 'docs' => '/docs']));
