<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Emails to ejen and staff. `template` (resources/views/mail/staff): permohonan_diterima, ejen_diluluskan,
 * ejen_ditolak, ejen_digantung, halaman_disemak, jemputan, set_semula, bayaran_komisen.
 */
class StaffMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public string $template, public string $subjectLine, public array $data) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->subjectLine);
    }

    public function content(): Content
    {
        return new Content(view: "mail.staff.{$this->template}", with: $this->data);
    }
}
