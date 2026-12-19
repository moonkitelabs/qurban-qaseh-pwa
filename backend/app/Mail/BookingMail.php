<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Customer emails about a booking. `template` is one of resit, diagih, pindah, disembelih, laporan
 * (visual reference: frontend/src/demo/EmailPreview.tsx). Data is prepared by App\Services\BookingMailer.
 */
class BookingMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public string $template, public string $subjectLine, public array $data) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->subjectLine);
    }

    public function content(): Content
    {
        return new Content(view: "mail.booking.{$this->template}", with: $this->data);
    }
}
