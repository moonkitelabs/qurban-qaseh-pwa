<?php

namespace App\Presenters;

use App\Models\Animal;
use App\Models\Package;
use App\Models\Programme;
use App\Support\Text;
use Illuminate\Support\Collection;

/** `Programme` and `ProgrammeCard` (frontend/src/api/types.ts) in snake_case. */
final class ProgrammePresenter
{
    public static function programme(Programme $p): array
    {
        /** @var Collection<int, Package> $packages */
        $packages = $p->packages->sortBy(fn (Package $pk) => array_search($pk->type, Text::PACKAGE_ORDER, true))->values();

        return [
            'id' => $p->id,
            'slug' => $p->slug,
            'title' => $p->title,
            'country' => $p->country,
            'region' => $p->region,
            'description' => $p->description,
            'cover_label' => $p->cover_label,
            'implementer_id' => $p->implementer_id,
            'season' => $p->season,
            'slaughter_start' => $p->slaughter_start?->toDateString(),
            'slaughter_end' => $p->slaughter_end?->toDateString(),
            'opens_at' => $p->opens_at?->toIso8601String(),
            'closes_at' => $p->closes_at?->toIso8601String(),
            'cattle_quota' => $p->cattle_quota,
            'goat_quota' => $p->goat_quota,
            'tag_prefix' => $p->tag_prefix,
            'local_cost_per_cow' => $p->local_cost_per_cow,
            'local_currency' => $p->local_currency,
            'packages' => $packages->map(fn (Package $pk) => [
                'type' => $pk->type, 'price_sen' => $pk->price_sen, 'quota' => $pk->quota, 'sold' => $pk->sold, 'held' => $pk->held,
            ])->all(),
            'status' => $p->status,
            'seo_title' => $p->seo_title,
            'seo_description' => $p->seo_description,
            'created_at' => $p->created_at->toIso8601String(),
            'cover_url' => $p->cover_url,
            'highlights' => $p->highlights ?? [],
            'gallery' => $p->gallery ?? [],
            'partner_note' => $p->partner_note,
        ];
    }

    public static function card(Programme $p): array
    {
        /** @var Animal|null $filling */
        $filling = $p->relationLoaded('fillingAnimals')
            ? $p->getRelation('fillingAnimals')->sortByDesc('shares_filled')->first()
            : Animal::query()->where('programme_id', $p->id)->where('type', 'lembu')->where('status', 'mengisi')
                ->orderByDesc('shares_filled')->first();
        $prices = $p->packages->pluck('price_sen');

        return [
            ...self::programme($p),
            'price_from_sen' => $prices->isEmpty() ? 0 : (int) $prices->min(),
            'filling_animal' => $filling ? ['tag' => $filling->tag, 'shares_filled' => $filling->shares_filled] : null,
            'is_full' => $p->packages->every(fn (Package $pk) => $pk->quota - $pk->sold - $pk->held <= 0),
            'is_closed' => self::isClosed($p),
        ];
    }

    public static function isClosed(Programme $p): bool
    {
        return $p->status !== 'dibuka' || ($p->closes_at !== null && $p->closes_at->isPast());
    }
}
