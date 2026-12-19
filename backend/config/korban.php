<?php

/*
| Korban Kasih domain configuration. Defaults mirror frontend/src/data/seed.ts (defaultSettings) and
| frontend/src/brand.ts. Live values are edited in Admin → Tetapan and stored in the `settings` table;
| these are only the starting values. Placeholders in [KURUNGAN] await the client.
*/

return [
    'brand' => [
        'name' => 'Korban Kasih',
        'site_url' => rtrim((string) env('FRONTEND_URL', 'https://korbankasih.com'), '/'),
    ],

    'settings_defaults' => [
        'commission' => ['default_rate' => 5, 'payout_schedule' => 'bulanan', 'minimum_payout_sen' => 10000],
        'payment' => [
            'link_validity_hours' => 48, 'fpx_enabled' => true, 'duitnow_enabled' => true,
            'gateway' => '[GERBANG BAYARAN · belum dipilih]', 'gateway_mode' => 'sandbox',
            'recipient_name' => 'Cahaya Care Global',
        ],
        'contact' => [
            'whatsapp_number' => '60192771779',
            'anti_scam_text' => 'Korban Kasih tidak menerima bayaran ke akaun peribadi atau akaun ejen. Bayar hanya melalui halaman bayaran rasmi atas nama Cahaya Care Global. Cahaya Care Global tidak bertanggungjawab ke atas sebarang bayaran yang dibuat ke akaun selain akaun rasmi penganjur.',
        ],
        'platform' => [
            'season_label' => 'Aidiladha 1448H', 'season_start' => '2026-10-15', 'season_end' => '2027-05-19',
            'email_sender' => ['spf' => false, 'dkim' => false, 'dmarc' => false],
        ],
        'organiser' => [
            'name' => 'Cahaya Care Global', 'registration_no' => '[NO. PENDAFTARAN]', 'licence_no' => '[NO. LESEN KUTIPAN]',
            'address' => 'No 11-1F Pinggiran Mutiara Utama, Mutiara Gombak, KM 11 Jalan Gombak, 53100 Kuala Lumpur',
            'email' => '[E-MEL PENGANJUR]', 'phone' => '019-277 1779', 'bank_account_masked' => '[AKAUN BANK PENGANJUR]',
        ],
        'branding' => [
            'preset' => 'ccg', 'colors' => ['primary' => '#085233', 'accent' => '#C9A24A', 'secondary' => '#5B2378'],
            'platform_logo_url' => null, 'platform_logo_light_url' => null, 'org_logo_url' => '/org/ccg-logo.jpg',
        ],
    ],

    /** Groups that need a fresh confirmation code to change (CONFIRMATION_REQUIRED). */
    'sensitive_settings' => ['payment'],

    /** Staging demo: POST /demo/login and /demo/reset, and every OTP is 123456. Never on in production. */
    'demo' => (bool) env('DEMO_ENDPOINTS', false) && env('APP_ENV') !== 'production',
    'demo_otp' => '123456',
    /** Optional shared password for the demo staff accounts (demo personas sign in through /demo/login without one). */
    'demo_password' => env('DEMO_PASSWORD'),
    /** ProductionSeeder: the first Platform Admin. */
    'first_admin' => ['name' => env('FIRST_ADMIN_NAME', 'Platform Admin'), 'email' => env('FIRST_ADMIN_EMAIL')],

    'otp' => [
        'ttl_minutes' => 10,
        'max_failures' => 5,
        'lockout_minutes' => 15,
    ],

    /** Customer tokens for "Tempahan saya" last 30 days (contract §1). */
    'customer_token_days' => 30,

    /** Admin logins need a TOTP code once enrolled (`php artisan user:totp`); always required in production. */
    'admin_totp_required' => env('APP_ENV') === 'production',
];
