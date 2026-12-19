<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Messages are Malay, except English for the Pelaksana field app (/api/pelaksana/*). */
class SetApiLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        app()->setLocale($request->is('api/pelaksana', 'api/pelaksana/*') ? 'en' : 'ms');

        return $next($request);
    }
}
