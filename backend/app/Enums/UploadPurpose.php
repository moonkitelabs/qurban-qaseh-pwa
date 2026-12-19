<?php

namespace App\Enums;

use App\Enums\Concerns\HasValues;

/** Mirrors `UploadPurpose` in frontend/src/api/types.ts. */
enum UploadPurpose: string
{
    use HasValues;

    case Logo = 'logo';
    case Profile = 'profile';
    case Programme = 'programme';
    case Proof = 'proof';
    case Document = 'document';
    case AgentLogo = 'agent_logo';
    case AgentCover = 'agent_cover';
    case AgentGallery = 'agent_gallery';
}
