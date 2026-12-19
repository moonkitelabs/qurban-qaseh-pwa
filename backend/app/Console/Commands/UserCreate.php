<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/** Create the first admin (or any staff login) from the command line. */
class UserCreate extends Command
{
    protected $signature = 'user:create {email} {name} {--role=admin}';

    protected $description = 'Create a staff login and print a one-time password';

    public function handle(): int
    {
        $role = (string) $this->option('role');
        if (! in_array($role, [Role::Admin->value, Role::Penganjur->value], true)) {
            $this->error('Role must be admin or penganjur. Ejen and Pelaksana logins are created in the app.');

            return self::FAILURE;
        }
        $password = Str::password(16, symbols: false);
        User::query()->create([
            'email' => mb_strtolower((string) $this->argument('email')),
            'name' => (string) $this->argument('name'),
            'role' => $role,
            'password' => $password,
            'is_active' => true,
        ]);
        $this->info("Created. Temporary password: {$password}");
        if ($role === 'admin') {
            $this->line('Next: php artisan user:totp '.$this->argument('email'));
        }

        return self::SUCCESS;
    }
}
