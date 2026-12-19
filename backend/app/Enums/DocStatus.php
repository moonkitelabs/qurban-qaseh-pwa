<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `DocStatus` in frontend/src/api/types.ts. */
enum DocStatus: string
{
    use HasValues;

    case DimuatNaik = 'dimuat_naik';
    case Disemak = 'disemak';
    case Ditolak = 'ditolak';
}
