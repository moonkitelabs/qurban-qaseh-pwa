<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * Writes the audit log for every staff, ejen and Pelaksana write (docs/backend-plan.md §3.1).
 * `action` and `detail` are the human text shown in Admin → Log audit, in Malay, like the mock's audit().
 */
class AuditLogger
{
    public const ROLE_LABELS = [
        'admin' => 'Platform Admin', 'penganjur' => 'Penganjur', 'agen' => 'Ejen',
        'pelaksana' => 'Pelaksana', 'pelanggan' => 'Pelanggan',
    ];

    /**
     * @param  array<string, mixed>|null  $before
     * @param  array<string, mixed>|null  $after
     */
    public function record(string $action, string $detail = '', ?Model $subject = null, ?array $before = null, ?array $after = null, ?string $subjectType = null, ?string $subjectId = null): AuditLog
    {
        $user = auth()->user();
        $isStaff = $user instanceof User;

        return AuditLog::query()->create([
            'actor_id' => $isStaff ? $user->getKey() : null,
            'actor_name' => $isStaff ? $user->name : 'Sistem',
            'actor_role' => $isStaff ? (self::ROLE_LABELS[$user->role] ?? $user->role) : 'Sistem',
            'action' => mb_substr($action, 0, 255),
            'detail' => $detail,
            'subject_type' => $subjectType ?? ($subject ? class_basename($subject) : null),
            'subject_id' => $subjectId ?? ($subject ? (string) $subject->getKey() : null),
            'before' => $before,
            'after' => $after,
            'ip' => request()->ip(),
        ]);
    }
}
