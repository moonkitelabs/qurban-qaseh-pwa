<?php

namespace App\Actions\Agents;

use App\Exceptions\ApiException;
use App\Models\Agent;
use App\Models\AgentDocument;
use App\Models\AgentPage;
use App\Services\StaffMailer;
use App\Support\AgentPageRules;
use App\Support\Text;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/** POST /agent-applications (§3.6). The page is stored with the application and reviewed with it. */
class ApplyAsAgent
{
    public const ORG_TYPES = ['yayasan', 'koperasi', 'ngo', 'persatuan', 'qariah_masjid', 'lain_lain'];

    public const DOC_TYPES = ['registration_cert', 'bank_statement', 'authority_letter'];

    public function __construct(private StaffMailer $mailer) {}

    /** @return array{id: string, code: string} */
    public function handle(array $in): array
    {
        $str = fn (string $k) => trim((string) ($in[$k] ?? ''));
        $code = strtoupper($str('suggested_code'));
        $contact = is_array($in['contact'] ?? null) ? $in['contact'] : [];
        $page = $in['page'] ?? [];
        if (is_string($page)) {
            $page = json_decode($page, true) ?: [];
        }
        $docs = $this->documents($in['documents'] ?? []);

        $f = [];
        if (! preg_match('/^[A-Z0-9]{4,8}$/', $code)) {
            $f['suggested_code'] = '4–8 huruf dan nombor';
        }
        if (! in_array($str('org_type'), self::ORG_TYPES, true)) {
            $f['org_type'] = 'Pilih jenis organisasi';
        }
        if ($str('org_name') === '' || mb_strlen($str('org_name')) > 200) {
            $f['org_name'] = 'Wajib diisi';
        }
        if ($str('registration_no') === '') {
            $f['registration_no'] = 'Wajib diisi';
        }
        if ($str('state') === '') {
            $f['state'] = 'Wajib diisi';
        }
        foreach (['name', 'position', 'phone', 'email'] as $k) {
            if (trim((string) ($contact[$k] ?? '')) === '') {
                $f["contact.{$k}"] = 'Wajib diisi';
            }
        }
        if (! isset($f['contact.email']) && ! filter_var(trim((string) $contact['email']), FILTER_VALIDATE_EMAIL)) {
            $f['contact.email'] = 'E-mel tidak sah';
        }
        if (! isset($f['contact.phone']) && ! Text::phoneValid((string) $contact['phone'])) {
            $f['contact.phone'] = 'No. telefon tidak sah';
        }
        if ($str('bank_name') === '') {
            $f['bank_name'] = 'Wajib diisi';
        }
        $acct = (string) preg_replace('/\D/', '', $str('bank_account'));
        if (strlen($acct) < 8 || strlen($acct) > 20) {
            $f['bank_account'] = 'No. akaun tidak sah';
        }
        if ($str('bank_account_holder') === '') {
            $f['bank_account_holder'] = 'Nama pemegang akaun mesti nama organisasi';
        }
        if (! filter_var($in['terms_accepted'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            $f['terms_accepted'] = 'Sila bersetuju dengan terma ejen';
        }
        if (! array_filter($docs, fn ($d) => $d['type'] === 'registration_cert')) {
            $f['documents'] = 'Sijil pendaftaran organisasi wajib dimuat naik';
        }
        $f += AgentPageRules::validate(is_array($page) ? $page : []);
        if ($f) {
            throw ApiException::validation($f, 'Sila semak maklumat permohonan.');
        }

        try {
            $agent = DB::transaction(function () use ($in, $str, $code, $contact, $acct, $docs, $page) {
                if (Agent::query()->where('code', $code)->exists()) {
                    throw ApiException::validation(['suggested_code' => 'Kod telah digunakan'], 'Kod ini telah digunakan. Cadangkan kod lain.');
                }
                $a = Agent::query()->create([
                    'code' => $code, 'org_type' => $str('org_type'), 'org_name' => Text::squish($str('org_name')), 'registration_no' => $str('registration_no'),
                    'state' => $str('state'), 'est_members' => max(0, (int) ($in['est_members'] ?? 0)),
                    'contact_name' => Text::squish((string) $contact['name']), 'contact_position' => trim((string) $contact['position']),
                    'contact_phone' => Text::intlPhone((string) $contact['phone']), 'contact_email' => mb_strtolower(trim((string) $contact['email'])),
                    'bank_name' => $str('bank_name'), 'bank_account' => $acct, 'bank_account_last4' => substr($acct, -4),
                    'bank_account_holder' => $str('bank_account_holder'), 'status' => 'menunggu', 'applied_at' => now(),
                ]);
                foreach ($docs as $d) {
                    $path = null;
                    if ($d['file'] instanceof UploadedFile) {
                        $path = $d['file']->store("private/agent-documents/{$a->id}");
                    }
                    AgentDocument::query()->create(['agent_id' => $a->id, 'type' => $d['type'], 'file_name' => $d['file_name'], 'path' => $path, 'status' => 'dimuat_naik']);
                }
                AgentPage::query()->create([
                    'agent_id' => $a->id, 'status' => 'menunggu_semakan', 'draft' => AgentPageRules::normalise((array) $page), 'submitted_at' => now(),
                ]);

                return $a;
            });
        } catch (UniqueConstraintViolationException) {
            throw ApiException::validation(['suggested_code' => 'Kod telah digunakan'], 'Kod ini telah digunakan. Cadangkan kod lain.');
        }
        $this->mailer->applicationReceived($agent);

        return ['id' => $agent->id, 'code' => $agent->code];
    }

    /** JSON `{ type, file_name }` (prototype) or multipart `documents[n][type]` + `documents[n][file]`. @return list<array{type: string, file_name: string, file: UploadedFile|null}> */
    private function documents(mixed $docs): array
    {
        $out = [];
        foreach (is_array($docs) ? $docs : [] as $d) {
            if (! is_array($d) || ! in_array($d['type'] ?? null, self::DOC_TYPES, true)) {
                continue;
            }
            $file = $d['file'] ?? null;
            if ($file instanceof UploadedFile) {
                $ok = $file->isValid() && $file->getSize() <= 10 * 1024 * 1024 && in_array($file->getMimeType(), ['application/pdf', 'image/jpeg', 'image/png'], true);
                if (! $ok) {
                    throw ApiException::validation(['documents' => 'Dokumen mesti PDF, JPEG atau PNG, maksimum 10 MB']);
                }
            }
            $name = $file instanceof UploadedFile ? $file->getClientOriginalName() : trim((string) ($d['file_name'] ?? ''));
            if ($name === '') {
                continue;
            }
            $out[] = ['type' => (string) $d['type'], 'file_name' => mb_substr(basename($name), 0, 200), 'file' => $file instanceof UploadedFile ? $file : null];
        }

        return $out;
    }
}
