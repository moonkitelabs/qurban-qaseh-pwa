<?php

namespace App\Support\Contract;

use Illuminate\Routing\Route as LaravelRoute;
use Illuminate\Support\Facades\Route;

/** Compares routes/api.php with the endpoints listed in docs/api-contract.md. */
final class ContractRoutes
{
    public static function contractPath(): string
    {
        return base_path('../docs/api-contract.md');
    }

    /** @return list<string> "METHOD /path" with parameters normalised to {} */
    public static function documented(): array
    {
        $md = (string) file_get_contents(self::contractPath());
        // "`POST /a/{id}/publish` · `/close` · `/status`" lists alternatives for the last segment.
        preg_match_all('/`(GET|POST|PUT|PATCH|DELETE) (\/[^`?\s]*)[^`]*`((?:\s*·\s*`\/[^`]+`)*)/', $md, $m, PREG_SET_ORDER);
        $out = [];
        foreach ($m as $x) {
            $out[] = $x[1].' '.self::normalise($x[2]);
            preg_match_all('/`(\/[^`?\s]+)`/', $x[3], $alts);
            foreach ($alts[1] as $alt) {
                $out[] = $x[1].' '.self::normalise(substr($x[2], 0, (int) strrpos($x[2], '/')).$alt);
            }
        }

        return array_values(array_unique($out));
    }

    /** @return list<string> */
    public static function registered(): array
    {
        $out = [];
        foreach (Route::getRoutes()->getRoutes() as $route) {
            /** @var LaravelRoute $route */
            $uri = $route->uri();
            if (! str_starts_with($uri, 'api/')) {
                continue;
            }
            foreach ($route->methods() as $method) {
                if (in_array($method, ['HEAD', 'OPTIONS'], true)) {
                    continue;
                }
                $out[] = $method.' '.self::normalise('/'.substr($uri, 4));
            }
        }

        return array_values(array_unique($out));
    }

    /** @return list<string> */
    public static function undocumented(): array
    {
        return array_values(array_diff(self::registered(), self::documented()));
    }

    /** @return list<string> */
    public static function missing(): array
    {
        return array_values(array_diff(self::documented(), self::registered()));
    }

    private static function normalise(string $path): string
    {
        return (string) preg_replace('/\{[^}]+\}/', '{}', rtrim($path, '/'));
    }
}
