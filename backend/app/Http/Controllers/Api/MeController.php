<?php

namespace App\Http\Controllers\Api;

use App\Actions\Bookings\ExpireIfStale;
use App\Exceptions\ApiException;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Programme;
use App\Presenters\StatusPresenter;
use App\Support\Actor;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

/** "Tempahan saya" (role pelanggan): every booking made with the verified email (§3.2). */
class MeController extends Controller
{
    /** GET /me/bookings: all seasons, newest first. */
    public function bookings(ExpireIfStale $expire): JsonResponse
    {
        $list = $this->mine()->orderByDesc('created_at')->get()
            ->map(fn (Booking $b) => StatusPresenter::view($expire->handle($b)))->all();

        return ApiResponse::ok($list);
    }

    /** GET /me/bookings/{ref} */
    public function booking(string $ref): JsonResponse
    {
        return ApiResponse::ok(StatusPresenter::view($this->one($ref, 'Tempahan tidak dijumpai untuk e-mel ini.')));
    }

    /** GET /me/saved-names */
    public function savedNames(): JsonResponse
    {
        $c = Customer::query()->where('email', Actor::customerEmail())->first();

        return ApiResponse::ok($c ? $c->savedNames()->orderBy('id')->pluck('name')->all() : []);
    }

    /** GET /me/bookings/{ref}/rebook: same package and names; the same programme if open, else an open one in that country. */
    public function rebook(string $ref): JsonResponse
    {
        $b = $this->one($ref, 'Tempahan tidak dijumpai.');
        $b->load(['programme', 'participants']);
        $p = $b->programme;
        $open = $p->status === 'dibuka' ? $p : Programme::query()->where('status', 'dibuka')->where('country', $p->country)->orderBy('created_at')->first();

        return ApiResponse::ok([
            'programme_slug' => $open?->slug, 'package_type' => $b->package_type, 'quantity' => $b->quantity,
            'names' => $b->participants->pluck('name')->all(),
        ]);
    }

    /** @return Builder<Booking> */
    private function mine(): Builder
    {
        $id = Customer::query()->where('email', Actor::customerEmail())->value('id');

        return Booking::query()->where('customer_id', $id ?? '-');
    }

    private function one(string $ref, string $message): Booking
    {
        $b = $this->mine()->where('ref', strtoupper($ref))->first();
        if (! $b) {
            throw ApiException::notFound($message);
        }

        return $b;
    }
}
