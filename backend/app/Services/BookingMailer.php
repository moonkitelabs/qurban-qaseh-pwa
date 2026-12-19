<?php

namespace App\Services;

use App\Mail\BookingMail;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\DistributionReport;
use App\Support\Fmt;
use App\Support\Text;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/** Builds and queues the customer emails (templates in resources/views/mail/booking). */
class BookingMailer
{
    public function __construct(private SettingsStore $settings) {}

    public function receipt(Booking $b): void
    {
        $b->loadMissing(['programme', 'participants']);
        $pkg = Text::PACKAGE_LABEL[$b->package_type].($b->package_type !== 'seekor_lembu' && $b->quantity > 1 ? " × {$b->quantity}" : '');
        $this->send($b, 'resit', "Resit {$b->ref} · {$b->programme->title}", ['rows' => [
            ['No. rujukan', $b->ref],
            ['Program', $b->programme->title],
            ['Pakej', $pkg],
            ['Nama peserta', $b->participants->pluck('name')->implode('; ')],
            ['Kaedah', $b->payment_method.($b->fpx_bank ? " · {$b->fpx_bank}" : '')],
            ['Jumlah dibayar', Fmt::money($b->amount_sen)],
            ['Dibayar kepada', (string) $this->settings->get('payment', 'recipient_name')],
        ]]);
    }

    public function allocated(Booking $b): void
    {
        $b->loadMissing(['programme', 'participants.animal']);
        $byTag = $b->participants->groupBy(fn (BookingParticipant $p) => $p->animal_id === null ? '' : $p->animal->tag);
        $rows = [];
        foreach ($byTag as $tag => $pts) {
            /** @var Animal|null $a */
            $a = $pts->first()?->animal;
            $label = ($a?->type === 'kambing' ? 'Kambing ' : 'Lembu ').$tag;
            $rows[] = ['Haiwan', $label];
            if ($a?->type === 'lembu') {
                $rows[] = ['Bahagian', Fmt::list($pts->pluck('share_no')->sort()->values()->all()).' daripada 7'];
            }
        }
        $p = $b->programme;
        $rows[] = ['Lokasi', trim(($p->region ? $p->region.', ' : '').$p->country)];
        $rows[] = ['Jangkaan sembelihan', Fmt::range($p->slaughter_start, $p->slaughter_end)];
        $first = $byTag->keys()->first();
        $this->send($b, 'diagih', "{$b->ref}: diagihkan ke ".(count($byTag) > 1 ? count($byTag).' haiwan' : ($b->package_type === 'kambing' ? 'Kambing ' : 'Lembu ').$first), ['rows' => $rows]);
    }

    /** @param list<array{0: string, 1: string}> $lines [name, "C-013 bhg 7 → C-012 bhg 3"] */
    public function allocationChanged(Booking $b, array $lines): void
    {
        $b->loadMissing('programme');
        $p = $b->programme;
        $rows = [...$lines, ['Program', $p->title], ['Jangkaan sembelihan', Fmt::range($p->slaughter_start, $p->slaughter_end)]];
        $this->send($b, 'pindah', "{$b->ref}: agihan bahagian dikemas kini", ['rows' => $rows]);
    }

    public function slaughtered(Booking $b, Animal $a): void
    {
        $b->loadMissing('programme');
        $p = $b->programme;
        $this->send($b, 'disembelih', 'Alhamdulillah, '.($a->type === 'kambing' ? 'Kambing ' : 'Lembu ').$a->tag.' telah disembelih', [
            'date' => Fmt::dateLong(now()), 'place' => trim(($p->region ? $p->region.', ' : '').$p->country),
        ]);
    }

    public function distributed(Booking $b, DistributionReport $r): void
    {
        $b->loadMissing('participants');
        $this->send($b, 'laporan', 'Laporan agihan & sijil qurban anda', [
            'rows' => [['Lokasi', $r->location], ['Keluarga menerima', number_format($r->est_families)], ['Pek daging', number_format($r->meat_packs)]],
            'names' => $b->participants->pluck('name')->all(),
        ]);
    }

    public function statusLink(Booking $b): void
    {
        $this->send($b, 'pautan', "Pautan status tempahan {$b->ref}", ['ref' => $b->ref]);
    }

    private function send(Booking $b, string $template, string $subject, array $data): void
    {
        $data += ['firstName' => Text::firstName($b->payer_name), 'statusUrl' => Text::siteUrl(Text::statusPath($b->ref, $b->token))];
        Mail::to($b->payer_email)->queue(new BookingMail($template, $subject, $data));
        // Log the attempt without the body (docs/backend-plan.md §6).
        Log::info('mail.queued', ['template' => $template, 'ref' => $b->ref]);
    }
}
