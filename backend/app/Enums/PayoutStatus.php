<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `PayoutStatus` in frontend/src/api/types.ts. */
enum PayoutStatus: string
{
    use HasValues;

    case Dijadualkan = 'dijadualkan';
    case Dibayar = 'dibayar';
}
