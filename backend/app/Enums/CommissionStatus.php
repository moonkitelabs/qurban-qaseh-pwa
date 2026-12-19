<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `CommissionStatus` in frontend/src/api/types.ts. */
enum CommissionStatus: string
{
    use HasValues;

    case Terkumpul = 'terkumpul';
    case DalamBayaran = 'dalam_bayaran';
    case Dibayar = 'dibayar';
    case DitarikBalik = 'ditarik_balik';
}
