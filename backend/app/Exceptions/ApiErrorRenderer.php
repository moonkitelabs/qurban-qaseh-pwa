<?php

namespace App\Exceptions;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

/** Renders every API failure as `{ error: { code, message, fields? } }` (docs/api-contract.md §2). */
final class ApiErrorRenderer
{
    public static function render(Throwable $e, Request $request): JsonResponse
    {
        [$code, $message, $status, $fields] = self::map($e);

        $body = ['code' => $code, 'message' => $message];
        if ($fields !== []) {
            $body['fields'] = $fields;
        }
        if ($status >= 500 && config('app.debug')) {
            $body['debug'] = ['exception' => $e::class, 'message' => $e->getMessage()];
        }

        $headers = $e instanceof HttpExceptionInterface ? $e->getHeaders() : [];

        return response()->json(['error' => $body], $status, $headers);
    }

    /** @return array{0: string, 1: string, 2: int, 3: array<string, string>} */
    private static function map(Throwable $e): array
    {
        return match (true) {
            $e instanceof ApiException => [$e->errorCode, $e->getMessage(), $e->status, $e->fields],
            $e instanceof ValidationException => ['VALIDATION_ERROR', __('api.validation'), 422, self::firstMessages($e)],
            $e instanceof AuthenticationException => ['UNAUTHENTICATED', __('api.unauthenticated'), 401, []],
            $e instanceof AuthorizationException, $e instanceof AccessDeniedHttpException => ['FORBIDDEN', __('api.forbidden'), 403, []],
            $e instanceof ModelNotFoundException, $e instanceof NotFoundHttpException => ['NOT_FOUND', __('api.not_found'), 404, []],
            $e instanceof ThrottleRequestsException => ['TOO_MANY_REQUESTS', __('api.too_many_requests'), 429, []],
            $e instanceof MethodNotAllowedHttpException => ['NOT_FOUND', __('api.method_not_allowed'), 405, []],
            $e instanceof HttpExceptionInterface && $e->getStatusCode() < 500 => ['CONFLICT', $e->getMessage() ?: __('api.conflict'), $e->getStatusCode(), []],
            default => ['SERVER_ERROR', __('api.server_error'), 500, []],
        };
    }

    /** @return array<string, string> field => first message */
    private static function firstMessages(ValidationException $e): array
    {
        return array_map(fn (array $messages) => (string) $messages[0], $e->errors());
    }
}
