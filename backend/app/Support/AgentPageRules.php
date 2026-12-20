<?php

namespace App\Support;

use App\Models\Agent;

/**
 * Halaman ejen rules, ported from frontend/src/lib/agentPage.ts (limits, validation, review flags, changed keys)
 * and frontend/src/data/agentPages.ts (starter content). Content is stored and sent in snake_case;
 * tests/Fixtures/agent-page-flags.json is generated from the front end to keep the flags identical.
 */
final class AgentPageRules
{
    public const LIMITS = ['tagline' => 120, 'message' => 600, 'note' => 140, 'caption' => 80, 'gallery' => 6, 'socials' => 4, 'signatory' => 60];

    /** kind => [label, allowed hosts|null] */
    public const SOCIAL_KINDS = [
        'facebook' => ['Facebook', ['facebook.com', 'fb.com', 'fb.me']],
        'instagram' => ['Instagram', ['instagram.com']],
        'tiktok' => ['TikTok', ['tiktok.com']],
        'website' => ['Laman web', null],
    ];

    /** Content key (snake_case, as stored) => camelCase name the front end uses in `changed[]`, and its label. */
    public const CONTENT_KEYS = [
        'logo_url' => ['logoUrl', 'Logo'], 'cover_url' => ['coverUrl', 'Foto muka depan'], 'tagline' => ['tagline', 'Slogan'],
        'message' => ['message', 'Mesej'], 'signatory' => ['signatory', 'Penandatangan'], 'programmes' => ['programmes', 'Program'],
        'gallery' => ['gallery', 'Foto komuniti'], 'contact' => ['contact', 'Hubungi'], 'socials' => ['socials', 'Media sosial'],
    ];

    public const ORG_TYPE_LABEL = ['individu' => 'Individu', 'yayasan' => 'Yayasan', 'koperasi' => 'Koperasi', 'ngo' => 'NGO', 'persatuan' => 'Persatuan', 'qariah_masjid' => 'Qariah Masjid', 'lain_lain' => 'Lain-lain'];

    private const PHONE_RE = '(?:\+?6)?01\d[\s-]?\d{3,4}[\s-]?\d{4}';

    private const MOBILE_RE = '/^(?:\+?6)?01\d-?\d{7,8}$/';

    private const ACCOUNT_RE = '/\d(?:[\s-]?\d){9,15}/';

    /** @return array<string, string> [regex, reason] */
    private static function checks(): array
    {
        return [
            '/\b(transfer|bank[\s-]?in|no\.?\s*akaun|nombor\s+akaun|akaun\s+(bank|kami|pertubuhan|persatuan|koperasi|masjid|yayasan)|bayar(an)?\s+(terus\s+)?(ke|kepada)\s+(kami|akaun|ejen)|deposit|tunai|cash|kutip(an)?\s+(wang|duit|bayaran))\b/i' => 'Kedengaran seperti arahan bayaran: ejen tidak boleh menerima wang',
            '/\bRM\s?\d/i' => 'Harga dalam teks: harga rasmi dipaparkan oleh sistem',
            '/(https?:\/\/|www\.)\S+/i' => 'Pautan dalam teks',
            '/'.self::PHONE_RE.'/' => 'Nombor telefon dalam teks: gunakan bahagian Hubungi (pilihan)',
        ];
    }

    public static function empty(): array
    {
        return [
            'logo_url' => null, 'cover_url' => null, 'tagline' => '', 'message' => '', 'signatory' => null, 'programmes' => [], 'gallery' => [],
            'contact' => ['show_whatsapp' => false, 'whatsapp' => '', 'show_email' => false, 'email' => ''], 'socials' => [],
        ];
    }

    /** Canonical shape and key order, so stored versions compare cleanly. Unknown keys are dropped. */
    public static function normalise(array $c): array
    {
        $str = fn ($v) => is_string($v) ? $v : (is_scalar($v) ? (string) $v : '');
        $nullStr = fn ($v) => is_string($v) && $v !== '' ? $v : null;
        $sig = $c['signatory'] ?? null;
        $contact = is_array($c['contact'] ?? null) ? $c['contact'] : [];

        return [
            'logo_url' => $nullStr($c['logo_url'] ?? null),
            'cover_url' => $nullStr($c['cover_url'] ?? null),
            'tagline' => $str($c['tagline'] ?? ''),
            'message' => $str($c['message'] ?? ''),
            'signatory' => is_array($sig) ? ['name' => $str($sig['name'] ?? ''), 'position' => $str($sig['position'] ?? '')] : null,
            'programmes' => array_values(array_map(fn ($p) => ['programme_id' => $str($p['programme_id'] ?? ''), 'note' => $str($p['note'] ?? '')], array_filter((array) ($c['programmes'] ?? []), 'is_array'))),
            'gallery' => array_values(array_map(function ($g) use ($str, $nullStr) {
                $item = ['id' => $str($g['id'] ?? ''), 'url' => $nullStr($g['url'] ?? null), 'caption' => $str($g['caption'] ?? '')];
                if (isset($g['link_url']) && is_string($g['link_url']) && $g['link_url'] !== '') {
                    $item['link_url'] = $g['link_url'];
                }

                return $item;
            }, array_filter((array) ($c['gallery'] ?? []), 'is_array'))),
            'contact' => [
                'show_whatsapp' => (bool) ($contact['show_whatsapp'] ?? false), 'whatsapp' => $str($contact['whatsapp'] ?? ''),
                'show_email' => (bool) ($contact['show_email'] ?? false), 'email' => $str($contact['email'] ?? ''),
            ],
            'socials' => array_values(array_map(fn ($s) => ['kind' => $str($s['kind'] ?? ''), 'url' => $str($s['url'] ?? '')], array_filter((array) ($c['socials'] ?? []), 'is_array'))),
        ];
    }

    /** Blocking field errors; keys as in the contract (logo_url, tagline, …). */
    public static function validate(array $c): array
    {
        $c = self::normalise($c);
        $L = self::LIMITS;
        $e = [];
        $len = fn (string $s) => mb_strlen($s);
        if (! $c['logo_url']) {
            $e['logo_url'] = 'Muat naik logo atau foto profil';
        }
        if (trim($c['tagline']) === '') {
            $e['tagline'] = 'Wajib diisi';
        } elseif ($len($c['tagline']) > $L['tagline']) {
            $e['tagline'] = "Maksimum {$L['tagline']} aksara";
        }
        if ($len($c['message']) > $L['message']) {
            $e['message'] = "Maksimum {$L['message']} aksara";
        }
        if ($c['signatory'] && (trim($c['signatory']['name']) === '' || trim($c['signatory']['position']) === '')) {
            $e['signatory'] = 'Isi nama dan jawatan, atau buang penandatangan';
        }
        foreach ($c['programmes'] as $p) {
            if ($len($p['note']) > $L['note']) {
                $e['programmes'] = "Nota program maksimum {$L['note']} aksara";
            }
        }
        if (count($c['gallery']) > $L['gallery']) {
            $e['gallery'] = "Maksimum {$L['gallery']} foto";
        } elseif (array_filter($c['gallery'], fn ($g) => ! $g['url'])) {
            $e['gallery'] = 'Muat naik foto atau buang item kosong';
        } elseif (array_filter($c['gallery'], fn ($g) => $len($g['caption']) > $L['caption'])) {
            $e['gallery'] = "Kapsyen maksimum {$L['caption']} aksara";
        }
        if ($c['contact']['show_whatsapp'] && ! preg_match(self::MOBILE_RE, (string) preg_replace('/\s/', '', $c['contact']['whatsapp']))) {
            $e['whatsapp'] = 'Nombor telefon bimbit, cth. 012-3456789';
        }
        if ($c['contact']['show_email'] && ! preg_match('/^\S+@\S+\.\S+$/', trim($c['contact']['email']))) {
            $e['email'] = 'E-mel tidak sah';
        }
        if (count($c['socials']) > $L['socials']) {
            $e['socials'] = "Maksimum {$L['socials']} pautan";
        } else {
            foreach ($c['socials'] as $s) {
                $host = str_starts_with($s['url'], 'https://') ? self::hostOf($s['url']) : null;
                $kind = self::SOCIAL_KINDS[$s['kind']] ?? null;
                if (! $host) {
                    $e['socials'] = 'Setiap pautan mesti bermula dengan https://';
                    break;
                }
                if ($kind && $kind[1] !== null && ! self::hostAllowed($host, $kind[1])) {
                    $e['socials'] = "Pautan {$kind[0]} mesti ke {$kind[1][0]}";
                    break;
                }
            }
        }

        return $e;
    }

    /** Things the reviewer should look at; they never block. @return list<array{field: string, label: string, reason: string, excerpt: string}> */
    public static function flags(array $c): array
    {
        $c = self::normalise($c);
        $out = [];
        self::scan('tagline', 'Slogan', $c['tagline'], $out);
        self::scan('message', 'Mesej', $c['message'], $out);
        if ($c['signatory']) {
            self::scan('signatory', 'Penandatangan', $c['signatory']['name'].' '.$c['signatory']['position'], $out);
        }
        foreach ($c['programmes'] as $i => $p) {
            self::scan('programmes', 'Nota program '.($i + 1), $p['note'], $out);
        }
        foreach ($c['gallery'] as $i => $g) {
            self::scan('gallery', 'Kapsyen foto '.($i + 1), $g['caption'], $out);
        }
        foreach ($c['socials'] as $s) {
            if ($s['kind'] === 'website') {
                $out[] = ['field' => 'socials', 'label' => 'Laman web', 'reason' => 'Laman web luar: semak kandungannya', 'excerpt' => $s['url']];
            }
        }

        return $out;
    }

    /** Content keys (camelCase, as the front end labels them) that differ between two versions. @return list<string> */
    public static function changedKeys(?array $a, ?array $b): array
    {
        if ($a === null && $b === null) {
            return [];
        }
        $base = $a !== null && $b !== null ? self::normalise($b) : self::empty();
        $cur = self::normalise($a ?? $b);
        $out = [];
        foreach (self::CONTENT_KEYS as $k => [$camel]) {
            if (json_encode($cur[$k]) !== json_encode($base[$k])) {
                $out[] = $camel;
            }
        }

        return $out;
    }

    /** The page shown for an approved ejen without a published page. */
    public static function starter(Agent $a): array
    {
        return [...self::empty(),
            'tagline' => (self::ORG_TYPE_LABEL[$a->org_type] ?? 'Organisasi')." di {$a->state} yang menyokong program qurban luar negara.",
            'message' => "{$a->org_name} ialah ejen berdaftar yang berkongsi program qurban ini kepada ahli dan komuniti kami. Pilih program di bawah dan tempah sendiri di laman rasmi. Bayaran dibuat terus kepada penganjur.",
        ];
    }

    /** Contact values the ejen did not opt in to are blanked; gallery items without a URL are dropped. */
    public static function publicContent(array $c): array
    {
        $c = self::normalise($c);
        $k = $c['contact'];
        $c['contact'] = ['show_whatsapp' => $k['show_whatsapp'], 'whatsapp' => $k['show_whatsapp'] ? $k['whatsapp'] : '', 'show_email' => $k['show_email'], 'email' => $k['show_email'] ? $k['email'] : ''];
        $c['gallery'] = array_values(array_filter($c['gallery'], fn ($g) => (bool) $g['url']));

        return $c;
    }

    private static function scan(string $field, string $label, string $text, array &$out): void
    {
        if ($text === '') {
            return;
        }
        foreach (self::checks() as $re => $reason) {
            if (preg_match($re, $text, $m, PREG_OFFSET_CAPTURE)) {
                $out[] = ['field' => $field, 'label' => $label, 'reason' => $reason, 'excerpt' => self::excerpt($text, $m[0][1], $m[0][0])];
            }
        }
        $noPhones = (string) preg_replace('/'.self::PHONE_RE.'/', ' ', $text);
        if (preg_match(self::ACCOUNT_RE, $noPhones, $m)) {
            $out[] = ['field' => $field, 'label' => $label, 'reason' => 'Nombor seperti akaun bank', 'excerpt' => $m[0]];
        }
    }

    private static function excerpt(string $text, int $byteAt, string $match): string
    {
        $at = mb_strlen(substr($text, 0, $byteAt));
        $total = mb_strlen($text);
        $from = max(0, $at - 30);
        $to = min($total, $at + mb_strlen($match) + 30);

        return ($from > 0 ? '…' : '').mb_substr($text, $from, $to - $from).($to < $total ? '…' : '');
    }

    private static function hostOf(string $url): ?string
    {
        $host = parse_url($url, PHP_URL_HOST);
        if (! is_string($host) || $host === '') {
            return null;
        }

        return (string) preg_replace('/^www\.|^m\./', '', strtolower($host));
    }

    private static function hostAllowed(string $host, array $hosts): bool
    {
        foreach ($hosts as $h) {
            if ($host === $h || str_ends_with($host, ".{$h}")) {
                return true;
            }
        }

        return false;
    }
}
