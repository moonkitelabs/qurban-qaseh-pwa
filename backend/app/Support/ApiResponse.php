<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Response;

/** Success envelopes from docs/api-contract.md §1: `{ data }`, and `{ data, meta, ...extras }` for lists. */
final class ApiResponse
{
    public static function ok(mixed $data, int $status = 200): JsonResponse
    {
        return response()->json(['data' => self::resolve($data)], $status);
    }

    public static function created(mixed $data): JsonResponse
    {
        return self::ok($data, 201);
    }

    public static function noContent(): Response
    {
        return response()->noContent();
    }

    /**
     * @param  class-string<JsonResource>|null  $resource
     * @param  array<string, mixed>  $extras  Extra top-level keys, e.g. totals.
     */
    public static function paginated(LengthAwarePaginator $page, ?string $resource = null, array $extras = []): JsonResponse
    {
        $items = $resource ? $resource::collection($page->items()) : $page->items();

        return response()->json([
            'data' => self::resolve($items),
            'meta' => ['page' => $page->currentPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
            ...$extras,
        ]);
    }

    /**
     * A plain list paginated in memory (small lists built by Actions).
     *
     * @param  list<mixed>  $rows
     * @param  array<string, mixed>  $extras
     */
    public static function paginatedArray(array $rows, ListQuery $q, array $extras = []): JsonResponse
    {
        $total = count($rows);
        $slice = array_slice($rows, ($q->page - 1) * $q->perPage, $q->perPage);

        return response()->json([
            'data' => self::resolve($slice),
            'meta' => ['page' => $q->page, 'per_page' => $q->perPage, 'total' => $total],
            ...$extras,
        ]);
    }

    private static function resolve(mixed $data): mixed
    {
        if ($data instanceof JsonResource) {
            return $data->resolve(request());
        }

        return $data;
    }
}
