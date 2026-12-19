<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;

/**
 * @property bool $marketing_consent
 * @property Carbon|null $first_booking_at
 * @property Carbon|null $last_booking_at
 * @property Carbon $created_at
 * @property Carbon $updated_at
 */
class Customer extends Model
{
    use HasApiTokens, HasPrefixedId;

    protected $table = 'customers';

    protected static string $idPrefix = 'cus';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'marketing_consent' => 'boolean',
            'first_booking_at' => 'datetime',
            'last_booking_at' => 'datetime',
        ];
    }

    /** @return HasMany<CustomerSavedName, $this> */
    public function savedNames(): HasMany
    {
        return $this->hasMany(CustomerSavedName::class);
    }

    /** @return HasMany<Booking, $this> */
    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }
}
