<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * An error the API reports on purpose, rendered as `{ error: { code, message, fields? } }`
 * (docs/api-contract.md §2). Messages are shown to users as written: Malay, or English under /pelaksana.
 */
class ApiException extends RuntimeException
{
    /** @param array<string, string> $fields */
    public function __construct(
        public readonly string $errorCode,
        string $message,
        public readonly int $status,
        public readonly array $fields = [],
    ) {
        parent::__construct($message);
    }

    /** A message from lang/{locale}/api.php, or the given text. */
    private static function msg(string $key, ?string $message): string
    {
        return $message ?? __("api.{$key}");
    }

    /** @param array<string, string> $fields */
    public static function validation(array $fields, ?string $message = null): self
    {
        return new self('VALIDATION_ERROR', self::msg('validation', $message), 422, $fields);
    }

    public static function otpInvalid(?string $message = null): self
    {
        return new self('OTP_INVALID', self::msg('otp_invalid', $message), 422);
    }

    public static function otpExpired(?string $message = null): self
    {
        return new self('OTP_EXPIRED', self::msg('otp_expired', $message), 422);
    }

    public static function lockedOut(string $untilIso, ?string $message = null): self
    {
        return new self('LOCKED_OUT', self::msg('locked_out', $message), 429, ['until' => $untilIso]);
    }

    public static function unauthenticated(?string $message = null): self
    {
        return new self('UNAUTHENTICATED', self::msg('unauthenticated', $message), 401);
    }

    public static function forbidden(?string $message = null): self
    {
        return new self('FORBIDDEN', self::msg('forbidden', $message), 403);
    }

    public static function notFound(?string $message = null): self
    {
        return new self('NOT_FOUND', self::msg('not_found', $message), 404);
    }

    public static function quotaExceeded(?string $message = null): self
    {
        return new self('QUOTA_EXCEEDED', self::msg('quota_exceeded', $message), 409);
    }

    public static function programmeClosed(?string $message = null): self
    {
        return new self('PROGRAMME_CLOSED', self::msg('programme_closed', $message), 409);
    }

    public static function referralInvalid(?string $message = null): self
    {
        return new self('REFERRAL_INVALID', self::msg('referral_invalid', $message), 422, ['referral_code' => self::msg('referral_invalid', $message)]);
    }

    public static function paymentExpired(?string $message = null): self
    {
        return new self('PAYMENT_EXPIRED', self::msg('payment_expired', $message), 409);
    }

    public static function confirmationRequired(?string $message = null): self
    {
        return new self('CONFIRMATION_REQUIRED', self::msg('confirmation_required', $message), 403);
    }

    public static function conflict(?string $message = null): self
    {
        return new self('CONFLICT', self::msg('conflict', $message), 409);
    }
}
