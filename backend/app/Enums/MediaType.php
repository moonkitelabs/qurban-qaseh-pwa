<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `MediaType` in frontend/src/api/types.ts. */
enum MediaType: string
{
    use HasValues;

    case Video = 'video';
    case Photo = 'photo';
}
