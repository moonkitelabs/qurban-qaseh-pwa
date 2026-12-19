<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Laravel\Sanctum\HasApiTokens;

/**
 * @property string $id
 * @property string $email
 */
class CustomerSession extends Model
{
    use HasApiTokens, HasPrefixedId;

    protected static string $idPrefix = 'cse';

    protected $guarded = [];

    public function customer(): ?Customer
    {
        return Customer::query()->where('email', $this->email)->first();
    }
}
