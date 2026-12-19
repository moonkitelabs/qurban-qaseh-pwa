<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property array|null $document
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class ContentDocument extends Model
{
    protected $table = 'content_documents';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'document' => 'array',
        ];
    }
}
