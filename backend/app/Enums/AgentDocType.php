<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `AgentDocType` in frontend/src/api/types.ts. */
enum AgentDocType: string
{
    use HasValues;

    case RegistrationCert = 'registration_cert';
    case BankStatement = 'bank_statement';
    case AuthorityLetter = 'authority_letter';
    case IcCopy = 'ic_copy';
    case SelfieIc = 'selfie_ic';
}
