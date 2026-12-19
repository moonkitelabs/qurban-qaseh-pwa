<?php

namespace Database\Seeders;

use App\Services\SettingsStore;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * The prototype's demo data, loaded from database/seeders/demo/seed.json (a snapshot of frontend/src/data/seed.ts,
 * see export-seed.ts). Dates that follow "now" in the prototype are moved forward by the whole days since
 * the snapshot was made, and payouts by whole months, so the demo looks current. Everything here is fictitious.
 * Used by `php artisan migrate --seed` outside production and by POST /demo/reset.
 */
class DemoSeeder extends Seeder
{
    private const FILE = __DIR__.'/demo/seed.json';

    private const ROLE = ['Platform Admin' => 'admin', 'Penganjur' => 'penganjur', 'Ejen' => 'agen', 'Pelaksana' => 'pelaksana', 'Sistem' => 'sistem'];

    private array $s;

    private int $shiftDays = 0;

    private int $shiftMonths = 0;

    /** @var array<string, true> */
    private array $relative = [];

    /** @var array<string, string> */
    private array $agentId = [];

    /** @var array<string, string> */
    private array $animalId = [];

    /** @var array<string, string> */
    private array $programmeBySlug = [];

    /** @var array<string, bool> */
    private array $tsCols = [];

    public function run(): void
    {
        $json = json_decode((string) file_get_contents(self::FILE), true);
        if (! is_array($json) || ! is_int($json['seedVersion'] ?? null) || ! isset($json['relative'])) {
            throw new RuntimeException('database/seeders/demo/seed.json is missing or not an export of the front-end seed.');
        }
        $this->s = $json;
        $generated = Carbon::parse($json['generatedAt']);
        $this->shiftDays = max(0, (int) floor($generated->diffInDays(now(), false)));
        $this->shiftMonths = (int) round($this->shiftDays / 30.44);
        $this->relative = array_fill_keys($json['relative'], true);

        DB::transaction(function () {
            $this->settingsAndContent();
            $this->implementersAndProgrammes();
            $this->customers();
            $this->agents();
            $this->bookings();
            $this->payouts();
            $this->field();
            $this->users();
            $this->audit();
            $this->sequences();
        });
        app(SettingsStore::class)->forget();
        Cache::forget('content.profile.public');
        $this->command?->info("Demo data loaded (seed v{$json['seedVersion']}, dates moved {$this->shiftDays} days).");
    }

    // ---------- helpers ----------

    /** A date from the snapshot at $path, shifted when it follows "now"; as a MySQL datetime in the app timezone. */
    private function at(?string $value, string $path, bool $months = false): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        $d = Carbon::parse($value)->setTimezone(config('app.timezone'));
        if ($months) {
            $d = $d->addMonthsNoOverflow($this->shiftMonths);
        } elseif (isset($this->relative[$path])) {
            $d = $d->addDays($this->shiftDays);
        }

        return $d->format('Y-m-d H:i:s');
    }

    private function date(?string $value): ?string
    {
        return $value ? Carbon::parse($value)->setTimezone(config('app.timezone'))->toDateString() : null;
    }

    /** camelCase keys to snake_case, recursively (stored JSON documents use the wire's snake_case). */
    public static function snake(mixed $v): mixed
    {
        if (! is_array($v)) {
            return $v;
        }
        $out = [];
        foreach ($v as $k => $x) {
            $out[is_string($k) ? Str::snake($k) : $k] = self::snake($x);
        }

        return $out;
    }

    private static function phone(string $p): string
    {
        return (string) preg_replace('/[^\d+]/', '', $p);
    }

    /** @param list<array<string, mixed>> $rows */
    private function insert(string $table, array $rows): void
    {
        $this->tsCols[$table] ??= Schema::hasColumn($table, 'updated_at');
        $now = now()->format('Y-m-d H:i:s');
        foreach (array_chunk($rows, 200) as $chunk) {
            if ($this->tsCols[$table]) {
                $chunk = array_map(fn ($r) => ['created_at' => $now, 'updated_at' => $now, ...$r], $chunk);
            }
            DB::table($table)->insert($chunk);
        }
    }

    private static function json(mixed $v): ?string
    {
        return $v === null ? null : (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    // ---------- sections ----------

    private function settingsAndContent(): void
    {
        $settings = self::snake($this->s['settings']);
        foreach ($settings as $group => $values) {
            DB::table('settings')->insert(['group' => $group, 'value' => self::json($values), 'created_at' => now(), 'updated_at' => now()]);
        }
        foreach (['organisation_profile' => 'profile', 'closing_kit' => 'closingKit'] as $key => $src) {
            $doc = self::snake($this->s[$src]);
            $doc['updated_at'] = Carbon::parse($this->at($this->s[$src]['updatedAt'], "{$src}.updatedAt"), config('app.timezone'))->toIso8601String();
            $this->insert('content_documents', [['key' => $key, 'document' => self::json($doc)]]);
        }
    }

    private function implementersAndProgrammes(): void
    {
        foreach ($this->s['implementers'] as $i => $m) {
            $this->insert('implementers', [['id' => $m['id'], 'name' => $m['name'], 'country' => $m['country'], 'contact_name' => $m['contactName'],
                'contact_email' => $m['contactEmail'], 'contact_phone' => $m['contactPhone'], 'last_active_at' => $this->at($m['lastActiveAt'] ?? null, "implementers.{$i}.lastActiveAt")]]);
        }
        foreach ($this->s['programmes'] as $i => $p) {
            $this->programmeBySlug[$p['slug']] = $p['id'];
            $this->insert('programmes', [[
                'id' => $p['id'], 'slug' => $p['slug'], 'title' => $p['title'], 'country' => $p['country'], 'region' => $p['region'] ?? '',
                'description' => $p['description'] ?? '', 'cover_label' => $p['coverLabel'] ?? '', 'cover_url' => $p['coverUrl'] ?? null,
                'highlights' => self::json(self::snake($p['highlights'] ?? [])), 'gallery' => self::json(self::snake($p['gallery'] ?? [])),
                'partner_note' => $p['partnerNote'] ?? '', 'implementer_id' => $p['implementerId'] ?? null, 'season' => $p['season'],
                'slaughter_start' => $p['slaughterStart'], 'slaughter_end' => $p['slaughterEnd'],
                'opens_at' => $this->at($p['opensAt'], "programmes.{$i}.opensAt"), 'closes_at' => $this->at($p['closesAt'], "programmes.{$i}.closesAt"),
                'cattle_quota' => $p['cattleQuota'], 'goat_quota' => $p['goatQuota'], 'tag_prefix' => $p['tagPrefix'],
                'local_cost_per_cow' => $p['localCostPerCow'] ?? null, 'local_currency' => $p['localCurrency'] ?? null, 'status' => $p['status'],
                'seo_title' => $p['seoTitle'] ?? '', 'seo_description' => $p['seoDescription'] ?? '',
                'created_at' => $this->at($p['createdAt'], "programmes.{$i}.createdAt"), 'updated_at' => now(),
            ]]);
            $this->insert('packages', array_map(fn ($k) => ['programme_id' => $p['id'], 'type' => $k['type'], 'price_sen' => $k['priceSen'],
                'quota' => $k['quota'], 'sold' => $k['sold'], 'held' => $k['held']], $p['packages']));
        }
        foreach ($this->s['implementers'] as $m) {
            $this->insert('programme_implementer', array_map(fn ($pid) => ['programme_id' => $pid, 'implementer_id' => $m['id']], $m['programmeIds']));
        }
        foreach ($this->s['retiredTags'] as $t) {
            $this->insert('retired_tags', [['programme_id' => $t['programmeId'] ?? null, 'tag' => is_string($t) ? $t : $t['tag']]]);
        }
        $rows = [];
        foreach ($this->s['animals'] as $i => $a) {
            $this->animalId[$a['tag']] = $a['id'];
            $rows[] = ['id' => $a['id'], 'programme_id' => $a['programmeId'], 'tag' => $a['tag'], 'type' => $a['type'], 'shares_filled' => $a['sharesFilled'],
                'status' => $a['status'], 'implementer_id' => $a['implementerId'] ?? null, 'local_cost' => $a['localCost'] ?? null, 'slaughter_day' => $a['slaughterDay'] ?? null,
                'created_at' => $this->at($a['createdAt'], "animals.{$i}.createdAt"), 'updated_at' => now()];
        }
        $this->insert('animals', $rows);
    }

    private function customers(): void
    {
        $rows = [];
        $names = [];
        foreach ($this->s['customers'] as $i => $c) {
            $first = $this->at($c['firstBookingAt'] ?? null, "customers.{$i}.firstBookingAt");
            $rows[] = ['id' => $c['id'], 'email' => mb_strtolower($c['email']), 'name' => $c['name'], 'phone' => self::phone($c['phone']),
                'marketing_consent' => (bool) $c['marketingConsent'], 'first_booking_at' => $first,
                'last_booking_at' => $this->at($c['lastBookingAt'] ?? null, "customers.{$i}.lastBookingAt"), 'created_at' => $first ?? now(), 'updated_at' => now()];
            foreach ($c['savedNames'] ?? [] as $n) {
                $names[] = ['customer_id' => $c['id'], 'name' => $n];
            }
        }
        $this->insert('customers', $rows);
        $this->insert('customer_saved_names', $names);
    }

    private function agents(): void
    {
        foreach ($this->s['agents'] as $i => $a) {
            $this->agentId[$a['code']] = $a['id'];
            $last4 = substr((string) preg_replace('/\D/', '', (string) ($a['bankAccountMasked'] ?? '')), -4) ?: '0000';
            // Fictitious account number ending in the masked digits.
            $account = '5'.str_pad((string) (crc32($a['id']) % 10_000_000), 7, '0', STR_PAD_LEFT).$last4;
            $this->insert('agents', [[
                'id' => $a['id'], 'code' => $a['code'], 'org_type' => $a['orgType'], 'org_name' => $a['orgName'], 'registration_no' => $a['registrationNo'] ?? '',
                'state' => $a['state'], 'est_members' => $a['estMembers'] ?? null, 'contact_name' => $a['contact']['name'], 'contact_position' => $a['contact']['position'] ?? '',
                'contact_phone' => $a['contact']['phone'], 'contact_email' => mb_strtolower($a['contact']['email']), 'bank_name' => $a['bankName'] ?? '',
                'bank_account' => Crypt::encryptString($account), 'bank_account_last4' => $last4, 'bank_account_holder' => $a['orgName'], 'status' => $a['status'],
                'special_rate_bp' => isset($a['specialRate']) ? (int) round($a['specialRate'] * 100) : null,
                'applied_at' => $this->at($a['appliedAt'] ?? null, "agents.{$i}.appliedAt"), 'approved_at' => $this->at($a['approvedAt'] ?? null, "agents.{$i}.approvedAt"),
                'approved_by' => $a['approvedBy'] ?? null, 'rejection_reason' => $a['rejectionReason'] ?? null,
                'suspended_reason' => $a['status'] === 'digantung' ? ($a['suspendedReason'] ?? 'Digantung sementara oleh Penganjur.') : null,
            ]]);
            $this->insert('agent_documents', array_map(fn ($d) => ['agent_id' => $a['id'], 'type' => $d['type'], 'file_name' => $d['fileName'], 'status' => $d['status'] ?? 'diterima'], $a['documents'] ?? []));
        }
        foreach ($this->s['agentPages'] as $i => $p) {
            $this->insert('agent_pages', [[
                'agent_id' => $this->agentId[$p['agentCode']], 'status' => $p['status'],
                'published' => self::json(self::snake($p['published'])), 'draft' => self::json(self::snake($p['draft'])), 'review_note' => $p['reviewNote'] ?? null,
                'submitted_at' => $this->at($p['submittedAt'] ?? null, "agentPages.{$i}.submittedAt"), 'published_at' => $this->at($p['publishedAt'] ?? null, "agentPages.{$i}.publishedAt"),
                'reviewed_by' => $p['reviewedBy'] ?? null,
            ]]);
        }
        $this->insert('referral_links', array_map(fn ($l) => ['id' => $l['id'], 'agent_id' => $this->agentId[$l['agentCode']],
            'programme_id' => $l['programmeSlug'] ? ($this->programmeBySlug[$l['programmeSlug']] ?? null) : null, 'clicks' => $l['clicks']], $this->s['links']));
    }

    private function bookings(): void
    {
        $consent = array_column($this->s['customers'], 'marketingConsent', 'id');
        $rows = $parts = $pays = $events = [];
        foreach ($this->s['bookings'] as $i => $b) {
            $created = $this->at($b['createdAt'], "bookings.{$i}.createdAt");
            $rows[] = [
                'ref' => $b['ref'], 'token' => $b['token'], 'customer_id' => $b['customerId'], 'programme_id' => $b['programmeId'], 'package_type' => $b['packageType'],
                'quantity' => $b['quantity'], 'amount_sen' => $b['amountSen'], 'payer_name' => $b['payer']['name'], 'payer_email' => mb_strtolower($b['payer']['email']),
                'payer_phone' => self::phone($b['payer']['phone']), 'marketing_consent' => (bool) ($consent[$b['customerId']] ?? false), 'source' => $b['source'],
                'agent_id' => $b['agentCode'] ? ($this->agentId[$b['agentCode']] ?? null) : null, 'agent_code' => $b['agentCode'], 'payment_method' => $b['paymentMethod'],
                'fpx_bank' => $b['fpxBank'], 'status' => $b['status'], 'wakalah_accepted_at' => $created, 'expires_at' => $this->at($b['expiresAt'], "bookings.{$i}.expiresAt"),
                'paid_at' => $this->at($b['paidAt'], "bookings.{$i}.paidAt"), 'refunded_at' => $this->at($b['refundedAt'], "bookings.{$i}.refundedAt"),
                'refund_reason' => $b['refundReason'] ?? ($b['status'] === 'dipulangkan' ? 'Permintaan pelanggan' : null), 'created_at' => $created, 'updated_at' => now(),
            ];
            foreach ($b['participants'] as $n => $p) {
                $parts[] = ['booking_ref' => $b['ref'], 'position' => $n + 1, 'name' => $p['name'],
                    'animal_id' => $p['animalTag'] ? ($this->animalId[$p['animalTag']] ?? null) : null, 'share_no' => $p['shareNo']];
            }
        }
        $this->insert('bookings', $rows);
        $this->insert('booking_participants', $parts);
        foreach ($this->s['payments'] as $i => $p) {
            $at = $this->at($p['createdAt'], "payments.{$i}.createdAt");
            $pays[] = ['id' => $p['id'], 'booking_ref' => $p['bookingRef'], 'gateway' => 'mock', 'gateway_bill_id' => $p['gatewayRef'], 'gateway_ref' => $p['gatewayRef'],
                'method' => $p['method'], 'bank' => $p['bank'], 'amount_sen' => $p['amountSen'], 'status' => $p['status'], 'paid_at' => $p['status'] === 'berjaya' ? $at : null,
                'created_at' => $at, 'updated_at' => $at];
        }
        $this->insert('payments', $pays);
        foreach ($this->s['events'] as $i => $e) {
            $events[] = ['id' => $e['id'], 'subject_type' => $e['subjectType'], 'subject_id' => $e['subjectId'], 'status' => $e['status'],
                'note' => $e['note'] ?? null, 'actor' => $e['by'] ?? 'Sistem', 'at' => $this->at($e['at'], "events.{$i}.at")];
        }
        $this->insert('status_events', $events);
    }

    private function payouts(): void
    {
        $rename = [];
        $rows = [];
        foreach ($this->s['payouts'] as $p) {
            $end = Carbon::parse($this->at($p['periodEnd'], '', true), config('app.timezone'));
            $id = preg_replace('/^BK-\d{4}-/', 'BK-'.$end->year.'-', $p['id']);
            $rename[$p['id']] = $id;
            $rows[] = ['id' => $id, 'agent_id' => $this->agentId[$p['agentCode']], 'period_start' => $this->date($this->at($p['periodStart'], '', true)),
                'period_end' => $end->toDateString(), 'amount_sen' => $p['amountSen'], 'booking_count' => $p['bookingCount'], 'status' => $p['status'],
                'scheduled_for' => $this->at($p['scheduledFor'], '', true), 'paid_at' => $this->at($p['paidAt'] ?? null, '', true), 'bank_ref' => $p['bankRef'] ?? null];
        }
        $this->insert('commission_payouts', $rows);
        $this->insert('commissions', array_map(fn ($c, $i) => [
            'id' => $c['id'], 'booking_ref' => $c['bookingRef'], 'agent_id' => $this->agentId[$c['agentCode']], 'base_sen' => $c['baseSen'],
            'rate_bp' => (int) round($c['rate'] * 100), 'amount_sen' => $c['amountSen'], 'status' => $c['status'],
            'payout_id' => $c['payoutId'] ? ($rename[$c['payoutId']] ?? $c['payoutId']) : null, 'earned_at' => $this->at($c['earnedAt'], "commissions.{$i}.earnedAt"),
        ], $this->s['commissions'], array_keys($this->s['commissions'])));
    }

    private function field(): void
    {
        $mime = ['video' => 'video/mp4', 'foto' => 'image/jpeg', 'photo' => 'image/jpeg'];
        $this->insert('media_items', array_map(fn ($m, $i) => [
            'id' => $m['id'], 'animal_id' => $this->animalId[$m['animalTag']], 'type' => $m['type'], 'label' => $m['label'],
            // No file behind demo media: the prototype shows labelled placeholders.
            'path' => 'private/media/demo/'.$m['animalTag'].'/'.$m['id'].($m['type'] === 'video' ? '.mp4' : '.jpg'), 'mime' => $mime[$m['type']] ?? 'application/octet-stream',
            'size_bytes' => 0, 'state' => $m['state'], 'uploaded_by' => $m['uploadedBy'], 'created_at' => $this->at($m['createdAt'], "media.{$i}.createdAt"), 'updated_at' => now(),
        ], $this->s['media'], array_keys($this->s['media'])));
        $this->insert('distribution_reports', array_map(fn ($r, $i) => [
            'id' => $r['id'], 'client_uuid' => $r['clientUuid'], 'programme_id' => $r['programmeId'], 'location' => $r['location'], 'date' => $r['date'],
            'est_families' => $r['estFamilies'], 'meat_packs' => $r['meatPacks'], 'animal_tags' => self::json($r['animalTags']), 'photos' => self::json($r['photos']),
            'submitted_by' => $r['submittedBy'], 'submitted_at' => $this->at($r['submittedAt'], "reports.{$i}.submittedAt"), 'queued_offline' => (bool) $r['queuedOffline'],
            'reviewed' => (bool) $r['reviewed'], 'reviewed_at' => $this->at($r['reviewedAt'] ?? null, "reports.{$i}.reviewedAt"),
        ], $this->s['reports'], array_keys($this->s['reports'])));
    }

    private function users(): void
    {
        $password = Hash::make((string) (config('korban.demo_password') ?: Str::random(40)));
        foreach ($this->s['users'] as $i => $u) {
            $this->insert('users', [[
                'id' => $u['id'], 'name' => $u['name'], 'email' => mb_strtolower($u['email']), 'password' => $password, 'role' => $u['role'],
                'agent_id' => $u['role'] === 'agen' ? ($this->agentId[$u['linkedId']] ?? null) : null,
                'implementer_id' => $u['role'] === 'pelaksana' ? $u['linkedId'] : null, 'is_active' => (bool) $u['active'],
                'last_login_at' => $this->at($u['lastLoginAt'] ?? null, "users.{$i}.lastLoginAt"),
                // Seed order decides the demo persona for a role (DemoController picks the oldest).
                'created_at' => now()->subMinutes(100 - $i), 'updated_at' => now(),
            ]]);
        }
    }

    private function audit(): void
    {
        $byName = array_column($this->s['users'], 'id', 'name');
        $this->insert('audit_logs', array_map(fn ($a, $i) => [
            'actor_id' => $byName[$a['user']] ?? null, 'actor_name' => $a['user'], 'actor_role' => self::ROLE[$a['role']] ?? mb_strtolower($a['role']),
            'action' => $a['action'], 'detail' => $a['detail'], 'created_at' => $this->at($a['at'], "audit.{$i}.at"),
        ], array_reverse($this->s['audit']), array_reverse(array_keys($this->s['audit']))));
    }

    private function sequences(): void
    {
        $max = [];
        foreach ($this->s['bookings'] as $b) {
            [$yy, $n] = [substr($b['ref'], 2, 2), (int) substr($b['ref'], 5)];
            $max["booking-{$yy}"] = max($max["booking-{$yy}"] ?? 0, $n);
        }
        foreach (DB::table('commission_payouts')->pluck('id') as $id) {
            [, $year, $n] = explode('-', $id);
            $max["payout-{$year}"] = max($max["payout-{$year}"] ?? 0, (int) $n);
        }
        foreach ($max as $name => $value) {
            DB::table('sequences')->insert(['name' => $name, 'value' => $value]);
        }
    }
}
