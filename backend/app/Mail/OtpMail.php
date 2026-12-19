<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OtpMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public string $code, public string $purpose) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Kod pengesahan {$this->code} · ".config('korban.brand.name'));
    }

    public function content(): Content
    {
        return new Content(view: 'mail.otp', with: [
            'code' => $this->code,
            'purposeText' => match ($this->purpose) {
                'status_lookup' => 'melihat status tempahan',
                'admin_confirm' => 'mengesahkan perubahan tetapan',
                default => 'log masuk ke Tempahan saya',
            },
        ]);
    }
}
