<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $actor_name
 * @property string $actor_role
 * @property string $action
 * @property string|null $detail
 * @property Carbon $created_at
 */
class AuditLog extends Model
{
    public const UPDATED_AT = null;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['before' => 'array', 'after' => 'array', 'created_at' => 'datetime'];
    }

    /** The `AuditLog` shape in frontend/src/api/types.ts. */
    public function toApi(): array
    {
        return [
            'id' => 'aud-'.$this->id,
            'at' => $this->created_at->toIso8601String(),
            'user' => $this->actor_name,
            'role' => $this->actor_role,
            'action' => $this->action,
            'detail' => $this->detail ?? '',
        ];
    }
}
