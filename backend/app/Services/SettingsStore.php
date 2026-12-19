<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\Cache;

/**
 * Settings groups (Admin → Tetapan). Values are stored snake_case, exactly as they go on the wire.
 * Missing groups or keys fall back to config('korban.settings_defaults'). Cached; writes bust the cache.
 */
class SettingsStore
{
    private const CACHE_KEY = 'korban.settings';

    /** @return array<string, array<string, mixed>> */
    public function all(): array
    {
        /** @var array<string, array<string, mixed>> */
        return Cache::rememberForever(self::CACHE_KEY, function () {
            /** @var array<string, array<string, mixed>> $defaults */
            $defaults = config('korban.settings_defaults');
            $stored = Setting::query()->pluck('value', 'group')->all();
            $out = [];
            foreach ($defaults as $group => $values) {
                $out[$group] = array_replace($values, is_array($stored[$group] ?? null) ? $stored[$group] : []);
            }

            return $out;
        });
    }

    /** @return array<string, mixed> */
    public function group(string $group): array
    {
        return $this->all()[$group] ?? [];
    }

    public function get(string $group, string $key, mixed $default = null): mixed
    {
        return $this->group($group)[$key] ?? $default;
    }

    /**
     * Replace one group. Returns the keys that changed.
     *
     * @param  array<string, mixed>  $values
     * @return list<string>
     */
    public function put(string $group, array $values, ?string $userId = null): array
    {
        $before = $this->group($group);
        $after = array_replace($before, $values);
        Setting::query()->updateOrCreate(['group' => $group], ['value' => $after, 'updated_by' => $userId]);
        $this->forget();

        return array_values(array_filter(array_keys($after), fn ($k) => json_encode($before[$k] ?? null) !== json_encode($after[$k])));
    }

    public function forget(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /** The public subset for GET /settings/public (contract §3.3). */
    public function public(): array
    {
        $s = $this->all();

        return [
            'organiser' => $s['organiser'],
            'whatsapp_number' => $s['contact']['whatsapp_number'],
            'anti_scam_text' => $s['contact']['anti_scam_text'],
            'season_label' => $s['platform']['season_label'],
            'fpx_enabled' => $s['payment']['fpx_enabled'],
            'duitnow_enabled' => $s['payment']['duitnow_enabled'],
            'link_validity_hours' => $s['payment']['link_validity_hours'],
            'branding' => $s['branding'],
        ];
    }

    /** The season code in the label, e.g. "1448H". */
    public function seasonCode(): string
    {
        return preg_match('/\d{4}H/', (string) $this->get('platform', 'season_label', ''), $m) ? $m[0] : '1448H';
    }
}
