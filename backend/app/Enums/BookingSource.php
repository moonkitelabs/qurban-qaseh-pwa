<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `BookingSource` in frontend/src/api/types.ts. */
enum BookingSource: string
{
    use HasValues;

    case CarianTerus = 'carian_terus';
    case RujukanAgen = 'rujukan_agen';
}
