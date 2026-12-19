<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $at
 */
class StatusEvent extends Model
{
    use HasPrefixedId;

    protected $table = 'status_events';

    protected static string $idPrefix = 'ev';

    protected $guarded = [];

    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'at' => 'datetime',
        ];
    }
}
