<?php

namespace App\Models;

use App\Enums\Role;
use App\Models\Concerns\HasPrefixedId;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;

/**
 * A staff, ejen or Pelaksana login. Exactly one role per user (`role` column); customers are not users
 * (they get `pelanggan` tokens on the Customer model).
 *
 * @property string $id
 * @property string $name
 * @property string $email
 * @property string $role
 * @property string|null $agent_id
 * @property string|null $implementer_id
 * @property bool $is_active
 * @property string|null $totp_secret
 * @property Carbon|null $totp_confirmed_at
 * @property Carbon|null $last_login_at
 */
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasPrefixedId, Notifiable;

    protected static string $idPrefix = 'usr';

    protected $fillable = ['name', 'email', 'password', 'role', 'agent_id', 'implementer_id', 'is_active', 'last_login_at'];

    protected $hidden = ['password', 'remember_token', 'totp_secret'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'totp_secret' => 'encrypted',
            'totp_confirmed_at' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    public function roleEnum(): Role
    {
        return Role::from($this->role);
    }

    public function hasRole(Role ...$roles): bool
    {
        return in_array($this->role, array_map(fn (Role $r) => $r->value, $roles), true);
    }
}
