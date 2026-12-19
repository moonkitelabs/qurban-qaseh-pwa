<?php

namespace App\Support;

use App\Exceptions\ApiException;
use App\Models\Agent;
use App\Models\CustomerSession;
use App\Models\User;

/** Who is calling: resolved from the bearer token (routes already passed `role:` middleware). */
final class Actor
{
    public static function user(): User
    {
        $u = auth()->user();
        if (! $u instanceof User) {
            throw ApiException::unauthenticated();
        }

        return $u;
    }

    public static function name(): string
    {
        $u = auth()->user();

        return $u instanceof User ? $u->name : 'Sistem';
    }

    /** The ejen organisation of an `agen` login. */
    public static function agent(): Agent
    {
        $agent = Agent::query()->find(self::user()->agent_id);
        if (! $agent) {
            throw ApiException::forbidden();
        }

        return $agent;
    }

    public static function implementerId(): string
    {
        $id = (string) self::user()->implementer_id;
        if ($id === '') {
            throw ApiException::forbidden();
        }

        return $id;
    }

    /** The verified email of a `pelanggan` token. */
    public static function customerEmail(): string
    {
        /** @var mixed $s */
        $s = auth()->user();
        if (! $s instanceof CustomerSession) {
            throw ApiException::unauthenticated();
        }

        return $s->email;
    }
}
