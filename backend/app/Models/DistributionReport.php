<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property array|null $animal_tags
 * @property array|null $photos
 * @property Carbon|null $date
 * @property int $est_families
 * @property int $meat_packs
 * @property Carbon|null $submitted_at
 * @property bool $queued_offline
 * @property bool $reviewed
 * @property Carbon|null $reviewed_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class DistributionReport extends Model
{
    use HasPrefixedId;

    protected $table = 'distribution_reports';

    protected static string $idPrefix = 'rpt';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'animal_tags' => 'array',
            'photos' => 'array',
            'date' => 'date',
            'est_families' => 'integer',
            'meat_packs' => 'integer',
            'submitted_at' => 'datetime',
            'queued_offline' => 'boolean',
            'reviewed' => 'boolean',
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Programme, $this> */
    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }
}
