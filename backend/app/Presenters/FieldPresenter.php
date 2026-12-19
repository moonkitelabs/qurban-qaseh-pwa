<?php

namespace App\Presenters;

use App\Models\DistributionReport;
use App\Models\MediaItem;
use App\Support\Files;

/** `MediaItem` and `DistributionReport` (frontend/src/api/types.ts). */
final class FieldPresenter
{
    public static function media(MediaItem $m, string $animalTag): array
    {
        return [
            'id' => $m->id, 'animal_tag' => $animalTag, 'type' => $m->type, 'label' => $m->label,
            'uploaded_by' => $m->uploaded_by, 'created_at' => $m->created_at->toIso8601String(), 'state' => $m->state,
            // Not in types.ts: signed URLs for viewing (contract §3.5 "media with signed URLs").
            'url' => $m->state === 'dimuat_naik' ? Files::url($m->path) : null,
            'thumbnail_url' => $m->state === 'dimuat_naik' ? Files::url($m->thumbnail_path) : null,
        ];
    }

    public static function report(DistributionReport $r): array
    {
        return [
            'id' => $r->id, 'client_uuid' => $r->client_uuid, 'programme_id' => $r->programme_id, 'location' => $r->location,
            'date' => $r->date?->toDateString(), 'est_families' => $r->est_families, 'meat_packs' => $r->meat_packs,
            'animal_tags' => $r->animal_tags ?? [],
            // A stored file (path with a folder) becomes a signed URL; a plain label, as the prototype field app sends, passes through.
            'photos' => array_values(array_filter(array_map(fn ($p) => str_contains((string) $p, '/') ? Files::url((string) $p) : (string) $p, $r->photos ?? []))),
            'submitted_by' => $r->submitted_by, 'submitted_at' => $r->submitted_at?->toIso8601String(),
            'queued_offline' => $r->queued_offline, 'reviewed' => $r->reviewed, 'reviewed_at' => $r->reviewed_at?->toIso8601String(),
        ];
    }
}
