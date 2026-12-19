<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $price_sen
 * @property int $quota
 * @property int $sold
 * @property int $held
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Package extends Model
{
    protected $table = 'packages';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'price_sen' => 'integer',
            'quota' => 'integer',
            'sold' => 'integer',
            'held' => 'integer',
        ];
    }

    /** @return BelongsTo<Programme, $this> */
    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }
}
