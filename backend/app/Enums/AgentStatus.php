<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `AgentStatus` in frontend/src/api/types.ts. */
enum AgentStatus: string
{
    use HasValues;

    case Menunggu = 'menunggu';
    case Aktif = 'aktif';
    case Ditolak = 'ditolak';
    case Digantung = 'digantung';
}
