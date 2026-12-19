<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $position
 * @property int|null $share_no
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class BookingParticipant extends Model
{
    protected $table = 'booking_participants';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'share_no' => 'integer',
        ];
    }

    /** @return BelongsTo<Booking, $this> */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class, 'booking_ref');
    }

    /** @return BelongsTo<Animal, $this> */
    public function animal(): BelongsTo
    {
        return $this->belongsTo(Animal::class);
    }
}
