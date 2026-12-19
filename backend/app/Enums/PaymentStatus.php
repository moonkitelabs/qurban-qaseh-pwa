<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `PaymentStatus` in frontend/src/api/types.ts. */
enum PaymentStatus: string
{
    use HasValues;

    case Dicipta = 'dicipta';
    case Berjaya = 'berjaya';
    case Gagal = 'gagal';
    case Tamat = 'tamat';
}
