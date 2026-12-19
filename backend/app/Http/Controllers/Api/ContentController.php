<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\ContentDocument;
use App\Services\AuditLogger;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/** Organisation profile and the ejen closing kit (§3.3, §3.7, §3.8). Stored whole as snake_case JSON documents. */
class ContentController extends Controller
{
    public const EMPTY_PROFILE = [
        'name' => '', 'short_name' => '', 'slogan' => '', 'intro' => '', 'focus_areas' => [], 'objective' => '', 'vision' => '', 'mission' => [],
        'core_values' => [], 'why_us' => [], 'process' => [], 'shariah' => ['advisor_name' => '', 'ruling_title' => '', 'ruling_points' => [], 'note' => ''],
        'people' => [], 'representatives' => [], 'collaborations' => [], 'documents' => [], 'activities' => [],
        'proof' => ['title' => '', 'note' => '', 'stats' => [], 'gallery' => []], 'agent_benefits' => [], 'updated_at' => null,
    ];

    public const EMPTY_KIT = ['intro' => '', 'formula' => [], 'objections' => [], 'partner_formula' => [], 'pdf_url' => null, 'updated_at' => null];

    public function __construct(private AuditLogger $audit) {}

    /** GET /organisation/profile: public, cached; private people, partners and letters removed. */
    public function publicProfile(): JsonResponse
    {
        $doc = Cache::rememberForever('content.profile.public', fn () => self::publicView($this->doc('organisation_profile', self::EMPTY_PROFILE)));

        return ApiResponse::ok($doc)->header('Cache-Control', 'public, max-age=300');
    }

    public static function publicView(array $p): array
    {
        $collabs = (array) ($p['collaborations'] ?? []);

        return [...$p,
            'people' => array_values(array_filter((array) ($p['people'] ?? []), fn ($x) => ! empty($x['public']))),
            'representatives' => array_map(fn ($x) => ! empty($x['show_name']) ? $x : [...$x, 'name' => '', 'photo_url' => null], (array) ($p['representatives'] ?? [])),
            'collaborations' => array_values(array_filter($collabs, fn ($x) => ! empty($x['public']))),
            'documents' => array_values(array_filter((array) ($p['documents'] ?? []), fn ($x) => ! empty($x['public']))),
            'collaboration_totals' => ['partners' => count($collabs), 'animals' => array_sum(array_map(fn ($c) => (int) ($c['animals'] ?? 0), $collabs))],
        ];
    }

    /** GET /penganjur/organisation/profile: everything, including private items. */
    public function profile(): JsonResponse
    {
        return ApiResponse::ok($this->doc('organisation_profile', self::EMPTY_PROFILE));
    }

    /** PUT /penganjur/organisation/profile: the whole document. */
    public function updateProfile(Request $request): JsonResponse
    {
        $in = $request->all();
        $f = [];
        if (trim((string) ($in['name'] ?? '')) === '') {
            $f['name'] = 'Wajib diisi';
        }
        if (trim((string) ($in['intro'] ?? '')) === '') {
            $f['intro'] = 'Wajib diisi';
        }
        foreach ((array) ($in['people'] ?? []) as $x) {
            if (trim((string) ($x['name'] ?? '')) === '' || trim((string) ($x['role'] ?? '')) === '') {
                $f['people'] = 'Setiap orang perlu nama dan jawatan';
            }
        }
        foreach ((array) ($in['representatives'] ?? []) as $x) {
            if (trim((string) ($x['country'] ?? '')) === '') {
                $f['representatives'] = 'Setiap wakil perlu negara';
            }
        }
        foreach ((array) ($in['documents'] ?? []) as $x) {
            if (trim((string) ($x['title'] ?? '')) === '') {
                $f['documents'] = 'Setiap dokumen perlu tajuk';
            }
        }
        if ($f) {
            throw ApiException::validation($f, 'Sila semak profil organisasi.');
        }
        $before = $this->doc('organisation_profile', self::EMPTY_PROFILE);
        $doc = [...array_intersect_key($in, self::EMPTY_PROFILE) + self::EMPTY_PROFILE, 'updated_at' => now()->toIso8601String()];
        $changed = array_values(array_filter(array_keys(self::EMPTY_PROFILE), fn ($k) => $k !== 'updated_at' && json_encode($before[$k] ?? null) !== json_encode($doc[$k])));
        $this->save('organisation_profile', $doc);
        Cache::forget('content.profile.public');
        $this->audit->record('Kemas kini profil organisasi', $changed ? 'Diubah: '.implode(', ', $changed) : 'Tiada perubahan');

        return ApiResponse::ok($doc);
    }

    /** GET /agen/closing-kit (ejen; also Penganjur for the editor) */
    public function closingKit(): JsonResponse
    {
        return ApiResponse::ok($this->doc('closing_kit', self::EMPTY_KIT));
    }

    /** PUT /penganjur/closing-kit */
    public function updateClosingKit(Request $request): JsonResponse
    {
        $in = $request->all();
        foreach ((array) ($in['objections'] ?? []) as $o) {
            if (trim((string) ($o['objection'] ?? '')) === '' || trim((string) ($o['answer'] ?? '')) === '') {
                throw ApiException::validation(['objections' => 'Lengkapkan bantahan dan jawapan'], 'Setiap bantahan perlu tajuk dan jawapan.');
            }
        }
        $doc = [...array_intersect_key($in, self::EMPTY_KIT) + self::EMPTY_KIT, 'updated_at' => now()->toIso8601String()];
        $this->save('closing_kit', $doc);
        $this->audit->record('Kemas kini kit closing ejen', count((array) $doc['objections']).' bantahan');

        return ApiResponse::ok($doc);
    }

    private function doc(string $key, array $empty): array
    {
        $d = ContentDocument::query()->where('key', $key)->value('document');

        return is_array($d) ? $d + $empty : $empty;
    }

    private function save(string $key, array $doc): void
    {
        ContentDocument::query()->updateOrCreate(['key' => $key], ['document' => $doc]);
    }
}
