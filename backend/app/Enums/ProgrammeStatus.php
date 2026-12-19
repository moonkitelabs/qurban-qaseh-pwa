<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `ProgrammeStatus` in frontend/src/api/types.ts. */
enum ProgrammeStatus: string
{
    use HasValues;

    case Draf = 'draf';
    case Dibuka = 'dibuka';
    case Ditutup = 'ditutup';
    case Selesai = 'selesai';
}
