<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $bank_account
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class AgentBankChangeRequest extends Model
{
    protected $table = 'agent_bank_change_requests';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'bank_account' => 'encrypted',
        ];
    }
}
