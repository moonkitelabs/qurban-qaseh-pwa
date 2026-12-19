<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property string $bank_account
 * @property int $special_rate_bp
 * @property int $est_members
 * @property Carbon|null $applied_at
 * @property Carbon|null $approved_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Agent extends Model
{
    use HasPrefixedId;

    protected $table = 'agents';

    protected static string $idPrefix = 'agt';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'bank_account' => 'encrypted',
            'special_rate_bp' => 'integer',
            'est_members' => 'integer',
            'applied_at' => 'datetime',
            'approved_at' => 'datetime',
        ];
    }

    public function documents(): HasMany
    {
        return $this->hasMany(AgentDocument::class);
    }

    public function page(): HasOne
    {
        return $this->hasOne(AgentPage::class);
    }

    public function links(): HasMany
    {
        return $this->hasMany(ReferralLink::class);
    }
}
