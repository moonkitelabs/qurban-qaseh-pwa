<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use PragmaRX\Google2FA\Google2FA;

/** Enrol a staff login in TOTP two-factor (required for admin in production). */
class UserTotp extends Command
{
    protected $signature = 'user:totp {email} {--confirm= : A code from the authenticator app, to finish enrolment} {--reset}';

    protected $description = 'Set up TOTP two-factor for a staff login';

    public function handle(): int
    {
        $g = new Google2FA;
        /** @var User|null $user */
        $user = User::query()->where('email', mb_strtolower((string) $this->argument('email')))->first();
        if (! $user) {
            $this->error('No such user.');

            return self::FAILURE;
        }
        if ($this->option('reset') || ! $user->totp_secret) {
            $user->forceFill(['totp_secret' => $g->generateSecretKey(32), 'totp_confirmed_at' => null])->save();
        }
        $secret = (string) $user->totp_secret;

        if ($code = $this->option('confirm')) {
            if (! $g->verifyKey($secret, (string) $code, 1)) {
                $this->error('That code is not valid. Check the device clock and try again.');

                return self::FAILURE;
            }
            $user->forceFill(['totp_confirmed_at' => now()])->save();
            $this->info('Two-factor is now required for this login.');

            return self::SUCCESS;
        }

        $this->line('Add this to the authenticator app, then run again with --confirm=<code>:');
        $this->line('  Secret: '.$secret);
        $this->line('  URL:    '.$g->getQRCodeUrl(config('korban.brand.name'), $user->email, $secret));

        return self::SUCCESS;
    }
}
