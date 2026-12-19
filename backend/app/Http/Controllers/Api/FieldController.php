<?php

namespace App\Http\Controllers\Api;

use App\Actions\Animals\SetAnimalStatus;
use App\Actions\Field\FieldMedia;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Animal;
use App\Models\DistributionReport;
use App\Models\Implementer;
use App\Models\MediaItem;
use App\Models\StatusEvent;
use App\Presenters\FieldPresenter;
use App\Presenters\OpsPresenter;
use App\Services\AgentStats;
use App\Services\AuditLogger;
use App\Support\Actor;
use App\Support\ApiResponse;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Pelaksana field app (§3.10). English messages; participant names only, never contact details. */
class FieldController extends Controller
{
    public function __construct(private FieldMedia $media) {}

    /** GET /pelaksana/animals: assigned programmes, current season, with names on them. */
    public function animals(AgentStats $stats): JsonResponse
    {
        $imp = Implementer::query()->with('programmes')->findOrFail(Actor::implementerId());
        $ids = array_values(array_intersect($imp->programmes->pluck('id')->all(), $stats->seasonProgrammeIds()));

        return ApiResponse::ok(Animal::query()->with('programme')->where('implementer_id', $imp->id)->whereIn('programme_id', $ids)
            ->where('shares_filled', '>', 0)->orderBy('slaughter_day')->orderBy('tag')->get()->map(fn (Animal $a) => $this->field($a))->all());
    }

    /** GET /pelaksana/animals/{tag} */
    public function animal(string $tag): JsonResponse
    {
        return ApiResponse::ok($this->detail($this->media->myAnimal($tag)));
    }

    /** PATCH /pelaksana/animals/{tag}/status { status: disembelih | diagihkan } */
    public function status(Request $request, string $tag, SetAnimalStatus $set): JsonResponse
    {
        $d = $request->validate(['status' => ['required', 'in:disembelih,diagihkan']]);
        $a = $set->handle($this->media->myAnimal($tag), $d['status'], Actor::name(), 'Status can only move forward.');
        Implementer::query()->whereKey(Actor::implementerId())->update(['last_active_at' => now()]);

        return ApiResponse::ok($this->detail($a));
    }

    /** POST /pelaksana/media/upload-url */
    public function uploadUrl(Request $request): JsonResponse
    {
        $d = $request->validate([
            'animal_tag' => ['required', 'string', 'max:20'], 'type' => ['required', 'in:video,photo'], 'mime' => ['required', 'string', 'max:100'],
            'size_bytes' => ['required', 'integer', 'min:1'], 'captured_at' => ['nullable', 'date'], 'label' => ['required', 'string', 'max:160'],
        ]);

        return ApiResponse::ok($this->media->requestUrl($d));
    }

    /** POST /pelaksana/media/{id}/complete */
    public function complete(string $id): JsonResponse
    {
        $m = $this->media->complete($id);

        return ApiResponse::ok(FieldPresenter::media($m, $m->animal->tag));
    }

    /** GET /pelaksana/media */
    public function myMedia(): JsonResponse
    {
        return ApiResponse::ok(MediaItem::query()->with('animal')->whereHas('animal', fn ($q) => $q->where('implementer_id', Actor::implementerId()))
            ->orderByDesc('created_at')->get()->map(fn (MediaItem $m) => FieldPresenter::media($m, $m->animal->tag))->all());
    }

    /** POST /pelaksana/reports: idempotent by client_uuid; covered animals move from disembelih to diagihkan. */
    public function submitReport(Request $request, AuditLogger $audit): JsonResponse
    {
        $d = $request->validate([
            'client_uuid' => ['required', 'string', 'max:64'], 'programme_id' => ['required', 'string'], 'location' => ['required', 'string', 'max:200'],
            'date' => ['required', 'date'], 'est_families' => ['required', 'integer', 'min:0'], 'meat_packs' => ['required', 'integer', 'min:0'],
            'animal_tags' => ['present', 'array'], 'animal_tags.*' => ['string', 'max:20'], 'photos' => ['required', 'array'], 'photos.*' => ['string', 'max:500'],
            'queued_offline' => ['boolean'],
        ]);
        $existing = DistributionReport::query()->where('client_uuid', $d['client_uuid'])->first();
        if ($existing) {
            return ApiResponse::ok(FieldPresenter::report($existing));
        }
        if (count($d['photos']) < 3 || count($d['photos']) > 5) {
            throw ApiException::validation(['photos' => 'Add 3 to 5 photos.'], 'Add 3 to 5 photos.');
        }
        $imp = Implementer::query()->with('programmes')->findOrFail(Actor::implementerId());
        if (! $imp->programmes->contains('id', $d['programme_id'])) {
            throw ApiException::validation(['programme_id' => 'Not assigned to you'], 'This programme is not assigned to you.');
        }
        try {
            $r = DB::transaction(function () use ($d, $imp, $audit) {
                $tags = Animal::query()->where('programme_id', $d['programme_id'])->where('implementer_id', $imp->id)
                    ->whereIn('tag', array_map('strtoupper', $d['animal_tags']))->pluck('tag')->all();
                $r = DistributionReport::query()->create([
                    'client_uuid' => $d['client_uuid'], 'programme_id' => $d['programme_id'], 'location' => $d['location'], 'date' => $d['date'],
                    'est_families' => $d['est_families'], 'meat_packs' => $d['meat_packs'], 'animal_tags' => $tags, 'photos' => $d['photos'],
                    'submitted_by' => $imp->id, 'submitted_by_user_id' => Actor::user()->id, 'submitted_at' => now(), 'queued_offline' => (bool) ($d['queued_offline'] ?? false),
                ]);
                foreach (Animal::query()->whereIn('tag', $tags)->where('status', 'disembelih')->lockForUpdate()->get() as $a) {
                    $a->update(['status' => 'diagihkan']);
                    StatusEvent::query()->create(['subject_type' => 'animal', 'subject_id' => $a->tag, 'status' => 'diagihkan', 'actor' => Actor::name(), 'at' => now()]);
                }
                $imp->update(['last_active_at' => now()]);
                $audit->record('Hantar laporan agihan', $r->location.($r->queued_offline ? ' · dihantar selepas luar talian' : ''), $r);

                return $r;
            });
        } catch (UniqueConstraintViolationException) {
            $r = DistributionReport::query()->where('client_uuid', $d['client_uuid'])->firstOrFail();
        }

        return ApiResponse::created(FieldPresenter::report($r));
    }

    /** GET /pelaksana/reports */
    public function reports(): JsonResponse
    {
        return ApiResponse::ok(DistributionReport::query()->with('programme')->where('submitted_by', Actor::implementerId())->orderByDesc('submitted_at')->get()
            ->map(fn (DistributionReport $r) => OpsPresenter::report($r))->all());
    }

    private function field(Animal $a): array
    {
        $a->loadMissing('programme');

        return [
            'tag' => $a->tag, 'programme_id' => $a->programme_id, 'type' => $a->type, 'programme_title' => $a->programme->title, 'country' => $a->programme->country,
            'status' => $a->status, 'shares_filled' => $a->shares_filled, 'names_count' => count(OpsPresenter::namesOn($a)),
            'slaughter_day' => $a->slaughter_day?->toDateString(), 'media_count' => MediaItem::query()->where('animal_id', $a->id)->where('state', 'dimuat_naik')->count(),
        ];
    }

    private function detail(Animal $a): array
    {
        return [...$this->field($a), 'names' => array_column(OpsPresenter::namesOn($a), 'name'),
            'media' => MediaItem::query()->where('animal_id', $a->id)->orderBy('created_at')->get()->map(fn (MediaItem $m) => FieldPresenter::media($m, $a->tag))->all()];
    }
}
