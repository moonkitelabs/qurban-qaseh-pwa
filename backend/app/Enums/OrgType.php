<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `OrgType` in frontend/src/api/types.ts. */
enum OrgType: string
{
    use HasValues;

    case Individu = 'individu';
    case Yayasan = 'yayasan';
    case Koperasi = 'koperasi';
    case Ngo = 'ngo';
    case Persatuan = 'persatuan';
    case QariahMasjid = 'qariah_masjid';
    case LainLain = 'lain_lain';
}
