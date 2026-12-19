<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $clicks
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class ReferralLink extends Model
{
    protected $table = 'referral_links';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'clicks' => 'integer',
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

    /** @return BelongsTo<Programme, $this> */
    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }
}
