<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property array|null $highlights
 * @property array|null $gallery
 * @property Carbon|null $slaughter_start
 * @property Carbon|null $slaughter_end
 * @property Carbon|null $opens_at
 * @property Carbon|null $closes_at
 * @property int $cattle_quota
 * @property int $goat_quota
 * @property int $local_cost_per_cow
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Programme extends Model
{
    use HasPrefixedId;

    protected $table = 'programmes';

    protected static string $idPrefix = 'prg';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'highlights' => 'array',
            'gallery' => 'array',
            'slaughter_start' => 'date',
            'slaughter_end' => 'date',
            'opens_at' => 'datetime',
            'closes_at' => 'datetime',
            'cattle_quota' => 'integer',
            'goat_quota' => 'integer',
            'local_cost_per_cow' => 'integer',
        ];
    }

    /** @return HasMany<Package, $this> */
    public function packages(): HasMany
    {
        return $this->hasMany(Package::class);
    }

    /** @return HasMany<Animal, $this> */
    public function animals(): HasMany
    {
        return $this->hasMany(Animal::class);
    }

    /** @return BelongsTo<Implementer, $this> */
    public function implementer(): BelongsTo
    {
        return $this->belongsTo(Implementer::class);
    }

    /** @return BelongsToMany<Implementer, $this> */
    public function implementers(): BelongsToMany
    {
        return $this->belongsToMany(Implementer::class, 'programme_implementer');
    }

    /** @return HasMany<Booking, $this> */
    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }
}
