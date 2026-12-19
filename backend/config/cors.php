<?php

// The front end is on Vercel; it calls the API with a bearer token (no cookies).
// CORS_ALLOWED_ORIGINS: comma-separated exact origins (production domain, localhost).
// CORS_ALLOWED_ORIGIN_PATTERNS: comma-separated regexes, e.g. for Vercel preview URLs.
$list = fn (string $key, string $default = '') => array_values(array_filter(array_map('trim', explode(',', (string) env($key, $default)))));

return [
    'paths' => ['api/*'],
    'allowed_methods' => ['*'],
    'allowed_origins' => $list('CORS_ALLOWED_ORIGINS', 'http://localhost:5173,http://localhost:4173'),
    'allowed_origins_patterns' => $list('CORS_ALLOWED_ORIGIN_PATTERNS'),
    'allowed_headers' => ['*'],
    'exposed_headers' => ['Content-Disposition'],
    'max_age' => 3600,
    'supports_credentials' => false,
];
