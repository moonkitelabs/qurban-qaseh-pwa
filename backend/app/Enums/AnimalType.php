<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `AnimalType` in frontend/src/api/types.ts. */
enum AnimalType: string
{
    use HasValues;

    case Lembu = 'lembu';
    case Kambing = 'kambing';
}
