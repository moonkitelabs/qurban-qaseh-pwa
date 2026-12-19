<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $referenced_at
 * @property int $size_bytes
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Upload extends Model
{
    use HasPrefixedId;

    protected $table = 'uploads';

    protected static string $idPrefix = 'upl';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'referenced_at' => 'datetime',
            'size_bytes' => 'integer',
        ];
    }
}
