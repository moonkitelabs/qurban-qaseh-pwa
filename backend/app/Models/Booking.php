<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $quantity
 * @property int $amount_sen
 * @property bool $marketing_consent
 * @property Carbon|null $wakalah_accepted_at
 * @property Carbon|null $expires_at
 * @property Carbon|null $paid_at
 * @property Carbon|null $refunded_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Booking extends Model
{
    protected $table = 'bookings';

    protected $primaryKey = 'ref';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'amount_sen' => 'integer',
            'marketing_consent' => 'boolean',
            'wakalah_accepted_at' => 'datetime',
            'expires_at' => 'datetime',
            'paid_at' => 'datetime',
            'refunded_at' => 'datetime',
        ];
    }

    public function getIncrementing(): bool
    {
        return false;
    }

    public function getKeyType(): string
    {
        return 'string';
    }

    /** @return HasMany<BookingParticipant, $this> */
    public function participants(): HasMany
    {
        return $this->hasMany(BookingParticipant::class, 'booking_ref')->orderBy('position');
    }

    /** @return BelongsTo<Programme, $this> */
    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }

    /** @return BelongsTo<Customer, $this> */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    /** @return BelongsTo<Agent, $this> */
    public function agent(): BelongsTo
    {
        return $this->belongsTo(Agent::class);
    }

    /** @return HasMany<Payment, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class, 'booking_ref');
    }

    /** @return HasOne<Commission, $this> */
    public function commission(): HasOne
    {
        return $this->hasOne(Commission::class, 'booking_ref');
    }
}
