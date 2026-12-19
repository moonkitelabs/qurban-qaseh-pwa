<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $base_sen
 * @property int $rate_bp
 * @property int $amount_sen
 * @property Carbon|null $earned_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Commission extends Model
{
    use HasPrefixedId;

    protected $table = 'commissions';

    protected static string $idPrefix = 'kom';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'base_sen' => 'integer',
            'rate_bp' => 'integer',
            'amount_sen' => 'integer',
            'earned_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Booking, $this> */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class, 'booking_ref');
    }

    /** @return BelongsTo<Agent, $this> */
    public function agent(): BelongsTo
    {
        return $this->belongsTo(Agent::class);
    }
}
