<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $size_bytes
 * @property Carbon|null $captured_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class MediaItem extends Model
{
    use HasPrefixedId;

    protected $table = 'media_items';

    protected static string $idPrefix = 'med';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'captured_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Animal, $this> */
    public function animal(): BelongsTo
    {
        return $this->belongsTo(Animal::class);
    }
}
