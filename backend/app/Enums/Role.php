<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `Role` in frontend/src/api/types.ts. */
enum Role: string
{
    use HasValues;

    case Pelanggan = 'pelanggan';
    case Admin = 'admin';
    case Penganjur = 'penganjur';
    case Agen = 'agen';
    case Pelaksana = 'pelaksana';
}
