<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $shares_filled
 * @property int $local_cost
 * @property Carbon|null $slaughter_day
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Animal extends Model
{
    use HasPrefixedId;

    protected $table = 'animals';

    protected static string $idPrefix = 'ani';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'shares_filled' => 'integer',
            'local_cost' => 'integer',
            'slaughter_day' => 'date',
        ];
    }

    /** @return BelongsTo<Programme, $this> */
    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }

    /** @return BelongsTo<Implementer, $this> */
    public function implementer(): BelongsTo
    {
        return $this->belongsTo(Implementer::class);
    }

    /** @return HasMany<BookingParticipant, $this> */
    public function participants(): HasMany
    {
        return $this->hasMany(BookingParticipant::class);
    }

    /** @return HasMany<MediaItem, $this> */
    public function media(): HasMany
    {
        return $this->hasMany(MediaItem::class);
    }
}
