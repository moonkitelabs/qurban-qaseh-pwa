<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\OtpCode;
use App\Models\OtpLockout;
use Illuminate\Support\Facades\Hash;

/**
 * Six-digit email codes: 10 minutes, 5 failed tries in the window locks the subject out for 15 minutes
 * (docs/api-contract.md §2: OTP_INVALID, OTP_EXPIRED, LOCKED_OUT). On the demo, every code is 123456.
 */
class OtpService
{
    /** Issue a fresh code (replacing any earlier one) and return it in plain text for the email. */
    public function issue(string $purpose, string $subject, ?string $bookingRef = null): string
    {
        $this->assertNotLocked($purpose, $subject);
        $code = config('korban.demo') ? (string) config('korban.demo_otp') : str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        OtpCode::query()->where('purpose', $purpose)->where('subject', $subject)->whereNull('consumed_at')->delete();
        OtpCode::query()->create([
            'purpose' => $purpose,
            'subject' => $subject,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes((int) config('korban.otp.ttl_minutes')),
            'booking_ref' => $bookingRef,
            'ip' => request()->ip(),
        ]);

        return $code;
    }

    /** Check and consume a code. Throws OTP_EXPIRED, OTP_INVALID or LOCKED_OUT. */
    public function verify(string $purpose, string $subject, string $code): OtpCode
    {
        $this->assertNotLocked($purpose, $subject);

        /** @var OtpCode|null $otp */
        $otp = OtpCode::query()->where('purpose', $purpose)->where('subject', $subject)
            ->whereNull('consumed_at')->latest('id')->first();
        if (! $otp || $otp->expires_at->isPast()) {
            throw ApiException::otpExpired();
        }
        if (! Hash::check(trim($code), $otp->code_hash)) {
            $otp->increment('attempts');
            $this->recordFailure($purpose, $subject);
            throw ApiException::otpInvalid(__('api.otp_invalid'));
        }

        $otp->update(['consumed_at' => now()]);
        OtpLockout::query()->where('purpose', $purpose)->where('subject', $subject)->delete();

        return $otp;
    }

    private function assertNotLocked(string $purpose, string $subject): void
    {
        /** @var OtpLockout|null $lock */
        $lock = OtpLockout::query()->where('purpose', $purpose)->where('subject', $subject)->first();
        if ($lock?->locked_until?->isFuture()) {
            throw ApiException::lockedOut($lock->locked_until->toIso8601String());
        }
    }

    private function recordFailure(string $purpose, string $subject): void
    {
        $window = (int) config('korban.otp.lockout_minutes');
        /** @var OtpLockout $lock */
        $lock = OtpLockout::query()->firstOrCreate(['purpose' => $purpose, 'subject' => $subject], ['window_started_at' => now()]);
        if ($lock->window_started_at === null || $lock->window_started_at->lt(now()->subMinutes($window))) {
            $lock->fill(['failures' => 0, 'window_started_at' => now(), 'locked_until' => null]);
        }
        $lock->failures++;
        if ($lock->failures >= (int) config('korban.otp.max_failures')) {
            $lock->locked_until = now()->addMinutes($window);
            $lock->save();
            throw ApiException::lockedOut($lock->locked_until->toIso8601String());
        }
        $lock->save();
    }
}
