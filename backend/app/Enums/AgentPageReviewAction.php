<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `AgentPageReviewAction` in frontend/src/api/types.ts. */
enum AgentPageReviewAction: string
{
    use HasValues;

    case Lulus = 'lulus';
    case Tolak = 'tolak';
    case Turunkan = 'turunkan';
    case Pulihkan = 'pulihkan';
}
