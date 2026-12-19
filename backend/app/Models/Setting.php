<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property string $group
 * @property array<string, mixed> $value
 */
class Setting extends Model
{
    protected $fillable = ['group', 'value', 'updated_by'];

    protected function casts(): array
    {
        return ['value' => 'array'];
    }
}
