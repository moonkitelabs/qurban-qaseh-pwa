<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Paging, sorting and search from the query string (docs/api-contract.md §1, Pagination).
 * Empty-string filters mean "no filter".
 */
final class ListQuery
{
    public function __construct(
        public readonly int $page = 1,
        public readonly int $perPage = 25,
        public readonly ?string $sort = null,
        public readonly ?string $search = null,
        /** @var array<string, string> */
        public readonly array $filters = [],
        public readonly bool $csv = false,
    ) {}

    public static function from(Request $request, int $defaultPerPage = 25): self
    {
        $filters = [];
        foreach ($request->query() as $k => $v) {
            if (is_string($v) && $v !== '' && ! in_array($k, ['page', 'per_page', 'sort', 'search', 'format'], true)) {
                $filters[$k] = $v;
            }
        }

        return new self(
            page: max(1, (int) $request->query('page', '1')),
            perPage: min(100, max(1, (int) $request->query('per_page', (string) $defaultPerPage))),
            sort: ($sort = self::str($request->query('sort'))) === null ? null : (str_starts_with($sort, '-') ? '-' : '').Str::snake(ltrim($sort, '-')),
            search: self::str($request->query('search')),
            filters: $filters,
            csv: $request->query('format') === 'csv',
        );
    }

    private static function str(mixed $v): ?string
    {
        return is_string($v) && trim($v) !== '' ? trim($v) : null;
    }

    public function filter(string $key): ?string
    {
        return $this->filters[$key] ?? null;
    }

    /**
     * Apply `sort` from an allowlist of API field => column.
     *
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @param  array<string, string>  $allowed
     * @return Builder<TModel>
     */
    public function applySort(Builder $query, array $allowed, string $default = '-created_at'): Builder
    {
        $sort = $this->sort ?? $default;
        $desc = str_starts_with($sort, '-');
        $field = ltrim($sort, '-');
        $column = $allowed[$field] ?? null;
        if ($column === null) {
            $desc = str_starts_with($default, '-');
            $column = $allowed[ltrim($default, '-')] ?? ltrim($default, '-');
        }

        return $query->orderBy($column, $desc ? 'desc' : 'asc');
    }

    /**
     * Case-insensitive search over columns.
     *
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @param  list<string>  $columns
     * @return Builder<TModel>
     */
    public function applySearch(Builder $query, array $columns): Builder
    {
        if ($this->search === null || $columns === []) {
            return $query;
        }
        $term = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], mb_strtolower($this->search)).'%';

        return $query->where(function (Builder $q) use ($columns, $term) {
            foreach ($columns as $c) {
                $q->orWhereRaw("LOWER({$c}) LIKE ?", [$term]);
            }
        });
    }

    /**
     * Sort computed rows by `sort` (snake_case key, `-` for descending), falling back to `$default`.
     *
     * @param  list<array<string, mixed>>  $rows
     * @param  list<string>  $allowed
     * @return list<array<string, mixed>>
     */
    public function sortRows(array $rows, array $allowed, string $default): array
    {
        $sort = $this->sort !== null && in_array(ltrim($this->sort, '-'), $allowed, true) ? $this->sort : $default;
        $desc = str_starts_with($sort, '-');
        $key = ltrim($sort, '-');
        usort($rows, function ($a, $b) use ($key, $desc) {
            $c = ($a[$key] ?? null) <=> ($b[$key] ?? null);

            return $desc ? -$c : $c;
        });

        return $rows;
    }

    /**
     * Keep rows where any of `$keys` contains the search term (case-insensitive).
     *
     * @param  list<array<string, mixed>>  $rows
     * @param  list<string>  $keys
     * @return list<array<string, mixed>>
     */
    public function searchRows(array $rows, array $keys): array
    {
        if ($this->search === null) {
            return $rows;
        }
        $term = mb_strtolower($this->search);

        return array_values(array_filter($rows, function ($r) use ($keys, $term) {
            foreach ($keys as $k) {
                if (str_contains(mb_strtolower((string) ($r[$k] ?? '')), $term)) {
                    return true;
                }
            }

            return false;
        }));
    }
}
