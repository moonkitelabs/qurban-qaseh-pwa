<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `PackageType` in frontend/src/api/types.ts. */
enum PackageType: string
{
    use HasValues;

    case BahagianLembu = 'bahagian_lembu';
    case SeekorLembu = 'seekor_lembu';
    case Kambing = 'kambing';
}
