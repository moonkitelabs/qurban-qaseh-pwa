<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $window_started_at
 * @property Carbon|null $locked_until
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class OtpLockout extends Model
{
    protected $table = 'otp_lockouts';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'window_started_at' => 'datetime',
            'locked_until' => 'datetime',
        ];
    }
}
