<?php

namespace App\Models\Concerns;

use Illuminate\Support\Str;

/**
 * String primary keys like the front end's (`prg-td27` in the seed, `prg_01jf…` when created).
 * The model sets `protected static string $idPrefix`.
 */
trait HasPrefixedId
{
    public static function bootHasPrefixedId(): void
    {
        static::creating(function (self $model) {
            if (empty($model->getKey())) {
                $model->setAttribute($model->getKeyName(), static::newPrefixedId());
            }
        });
    }

    public static function newPrefixedId(): string
    {
        return static::$idPrefix.'_'.strtolower((string) Str::ulid());
    }

    public function getIncrementing(): bool
    {
        return false;
    }

    public function getKeyType(): string
    {
        return 'string';
    }
}
