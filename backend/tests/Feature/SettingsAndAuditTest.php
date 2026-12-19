<?php

use App\Models\User;
use App\Services\AuditLogger;
use App\Services\SettingsStore;

it('falls back to defaults and stores changes per group', function () {
    $s = app(SettingsStore::class);
    expect($s->get('commission', 'default_rate'))->toBe(5)
        ->and($s->seasonCode())->toBe('1448H');

    $changed = $s->put('commission', ['default_rate' => 6]);
    expect($changed)->toBe(['default_rate'])
        ->and(app(SettingsStore::class)->get('commission', 'default_rate'))->toBe(6)
        ->and($s->get('commission', 'minimum_payout_sen'))->toBe(10000);
});

it('exposes only the public subset', function () {
    $public = app(SettingsStore::class)->public();
    expect(array_keys($public))->toBe(['organiser', 'whatsapp_number', 'anti_scam_text', 'season_label', 'fpx_enabled', 'duitnow_enabled', 'link_validity_hours', 'branding']);
});

it('records the actor in the audit log', function () {
    $this->actingAs(User::factory()->role('admin')->create(['name' => 'Aisyah']));
    $log = app(AuditLogger::class)->record('Kemas kini tetapan komisen', 'Diubah: default_rate');

    expect($log->toApi())->toMatchArray(['user' => 'Aisyah', 'role' => 'Platform Admin', 'action' => 'Kemas kini tetapan komisen', 'detail' => 'Diubah: default_rate'])
        ->and($log->toApi()['at'])->toEndWith('+08:00');
});
