<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `BookingStatus` in frontend/src/api/types.ts. */
enum BookingStatus: string
{
    use HasValues;

    case MenungguBayaran = 'menunggu_bayaran';
    case Dibayar = 'dibayar';
    case Gagal = 'gagal';
    case TamatTempoh = 'tamat_tempoh';
    case Dibatalkan = 'dibatalkan';
    case Dipulangkan = 'dipulangkan';
}
