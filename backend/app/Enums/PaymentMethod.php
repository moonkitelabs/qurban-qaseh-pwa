<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `PaymentMethod` in frontend/src/api/types.ts. */
enum PaymentMethod: string
{
    use HasValues;

    case Fpx = 'FPX';
    case DuitnowQr = 'DuitNow QR';
}
