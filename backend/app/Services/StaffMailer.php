<?php

namespace App\Services;

use App\Mail\StaffMail;
use App\Models\Agent;
use App\Models\User;
use Illuminate\Auth\Passwords\PasswordBroker;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;

/** Ejen and staff emails, and the one-time link to set a password (served by routes/web.php). */
class StaffMailer
{
    public function applicationReceived(Agent $a): void
    {
        $this->send($a->contact_email, 'permohonan_diterima', "Permohonan ejen diterima: {$a->org_name}", ['agent' => $a]);
    }

    public function agentApproved(Agent $a, ?User $newUser): void
    {
        $this->send($a->contact_email, 'ejen_diluluskan', "Permohonan ejen diluluskan: kod {$a->code}", [
            'agent' => $a, 'setPasswordUrl' => $newUser ? $this->setPasswordUrl($newUser) : null, 'loginUrl' => self::portalUrl('agen'),
        ]);
    }

    public function agentRejected(Agent $a): void
    {
        $this->send($a->contact_email, 'ejen_ditolak', 'Keputusan permohonan ejen', ['agent' => $a]);
    }

    public function agentSuspended(Agent $a, string $reason): void
    {
        $this->send($a->contact_email, 'ejen_digantung', "Akaun ejen {$a->code} digantung", ['agent' => $a, 'reason' => $reason]);
    }

    public function pageReviewed(Agent $a, string $action, string $note): void
    {
        $subject = ['lulus' => 'Halaman ejen anda telah diterbitkan', 'tolak' => 'Perubahan halaman ejen tidak diluluskan', 'turunkan' => 'Halaman ejen anda telah diturunkan'][$action] ?? 'Halaman ejen dikemas kini';
        $this->send($a->contact_email, 'halaman_disemak', $subject, ['agent' => $a, 'action' => $action, 'note' => $note]);
    }

    public function invite(User $u): void
    {
        $this->send($u->email, 'jemputan', 'Akaun '.config('korban.brand.name').' anda', ['user' => $u, 'setPasswordUrl' => $this->setPasswordUrl($u)]);
    }

    public function reset(User $u): void
    {
        $this->send($u->email, 'set_semula', 'Tetapkan semula kata laluan', ['user' => $u, 'setPasswordUrl' => $this->setPasswordUrl($u)]);
    }

    public static function portalUrl(string $role): string
    {
        return rtrim((string) config('korban.brand.site_url'), '/').'/'.$role;
    }

    public function setPasswordUrl(User $u): string
    {
        /** @var PasswordBroker $broker */
        $broker = Password::broker();
        $token = $broker->createToken($u);

        return url('/kata-laluan').'?'.http_build_query(['token' => $token, 'email' => $u->email]);
    }

    public function send(string $to, string $template, string $subject, array $data): void
    {
        Mail::to($to)->queue(new StaffMail($template, $subject, $data));
        Log::info('mail.queued', ['template' => $template]);
    }
}
