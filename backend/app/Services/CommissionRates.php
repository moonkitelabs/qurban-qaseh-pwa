<?php

namespace App\Services;

use App\Models\Agent;
use App\Support\Money;

/** An agent's rate in percent: the special rate, else the default (frontend/src/lib/commission.ts rateFor). */
class CommissionRates
{
    public function __construct(private SettingsStore $settings) {}

    public function rateBp(?Agent $agent): int
    {
        $special = $agent === null ? null : $agent->special_rate_bp;
        if ($special !== null && $special > 0) {
            return $special;
        }

        return Money::percentToBp((float) $this->settings->get('commission', 'default_rate', 5));
    }

    public function ratePercent(?Agent $agent): float|int
    {
        return Money::bpToPercent($this->rateBp($agent));
    }
}
