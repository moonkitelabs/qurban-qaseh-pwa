<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $amount_sen
 * @property int $booking_count
 * @property Carbon|null $period_start
 * @property Carbon|null $period_end
 * @property Carbon|null $scheduled_for
 * @property Carbon|null $paid_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class CommissionPayout extends Model
{
    protected $table = 'commission_payouts';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'amount_sen' => 'integer',
            'booking_count' => 'integer',
            'period_start' => 'date',
            'period_end' => 'date',
            'scheduled_for' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    public function getIncrementing(): bool
    {
        return false;
    }

    public function getKeyType(): string
    {
        return 'string';
    }

    /** @return BelongsTo<Agent, $this> */
    public function agent(): BelongsTo
    {
        return $this->belongsTo(Agent::class);
    }

    /** @return HasMany<Commission, $this> */
    public function commissions(): HasMany
    {
        return $this->hasMany(Commission::class, 'payout_id');
    }
}
