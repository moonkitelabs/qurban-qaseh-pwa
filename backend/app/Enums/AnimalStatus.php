<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `AnimalStatus` in frontend/src/api/types.ts. */
enum AnimalStatus: string
{
    use HasValues;

    case Mengisi = 'mengisi';
    case Penuh = 'penuh';
    case Disembelih = 'disembelih';
    case Diagihkan = 'diagihkan';
}
