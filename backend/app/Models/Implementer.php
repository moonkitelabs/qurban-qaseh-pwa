<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $last_active_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Implementer extends Model
{
    use HasPrefixedId;

    protected $table = 'implementers';

    protected static string $idPrefix = 'imp';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'last_active_at' => 'datetime',
        ];
    }

    /** @return BelongsToMany<Programme, $this> */
    public function programmes(): BelongsToMany
    {
        return $this->belongsToMany(Programme::class, 'programme_implementer');
    }
}
