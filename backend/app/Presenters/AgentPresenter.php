<?php

namespace App\Presenters;

use App\Models\Agent;
use App\Models\AgentDocument;
use App\Models\AgentPage;
use App\Support\Money;

/** `Agent`, `AgentPage` (frontend/src/api/types.ts). The bank account is always masked. */
final class AgentPresenter
{
    public static function agent(Agent $a): array
    {
        $a->loadMissing('documents');

        return [
            'id' => $a->id, 'code' => $a->code, 'org_name' => $a->org_name, 'org_type' => $a->org_type, 'registration_no' => $a->registration_no,
            'state' => $a->state, 'est_members' => $a->est_members,
            'contact' => ['name' => $a->contact_name, 'position' => $a->contact_position, 'phone' => $a->contact_phone, 'email' => $a->contact_email],
            'bank_name' => $a->bank_name, 'bank_account_masked' => '·····'.$a->bank_account_last4,
            'documents' => $a->documents->map(fn (AgentDocument $d) => ['type' => $d->type, 'file_name' => $d->file_name, 'status' => $d->status])->values()->all(),
            'status' => $a->status, 'special_rate' => $a->special_rate_bp === null ? null : Money::bpToPercent($a->special_rate_bp),
            'applied_at' => $a->applied_at?->toIso8601String(), 'approved_at' => $a->approved_at?->toIso8601String(),
            'approved_by' => $a->approved_by, 'rejection_reason' => $a->rejection_reason,
        ];
    }

    public static function page(AgentPage $p, string $code): array
    {
        return [
            'agent_code' => $code, 'status' => $p->status, 'published' => $p->published, 'draft' => $p->draft, 'review_note' => $p->review_note,
            'submitted_at' => $p->submitted_at?->toIso8601String(), 'published_at' => $p->published_at?->toIso8601String(), 'reviewed_by' => $p->reviewed_by,
        ];
    }
}
