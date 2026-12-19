<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `AgentPageStatus` in frontend/src/api/types.ts. */
enum AgentPageStatus: string
{
    use HasValues;

    case Draf = 'draf';
    case MenungguSemakan = 'menunggu_semakan';
    case Diterbitkan = 'diterbitkan';
    case Ditolak = 'ditolak';
    case Diturunkan = 'diturunkan';
}
