<?php

namespace App\Providers;

use App\Models\CustomerSession;
use App\Models\User;
use App\Payments\MockGateway;
use App\Payments\PaymentGateway;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(PaymentGateway::class, fn () => match (config('services.payments.gateway')) {
            'mock' => new MockGateway,
            default => throw new \RuntimeException('Unknown PAYMENT_GATEWAY: '.config('services.payments.gateway')),
        });
    }

    public function boot(): void
    {
        Model::preventAccessingMissingAttributes(! $this->app->isProduction());
        Relation::enforceMorphMap(['user' => User::class, 'customer_session' => CustomerSession::class]);

        $key = fn (Request $r, string $extra = '') => $r->ip().'|'.mb_strtolower((string) $r->input('email', '')).$extra;

        RateLimiter::for('login', fn (Request $r) => Limit::perMinute(10)->by($key($r)));
        RateLimiter::for('otp', fn (Request $r) => [Limit::perMinute(5)->by($r->ip()), Limit::perHour(10)->by($key($r))]);
        RateLimiter::for('otp-verify', fn (Request $r) => Limit::perMinute(10)->by($key($r)));
        RateLimiter::for('public-write', fn (Request $r) => [Limit::perMinute(10)->by($r->ip()), Limit::perHour(60)->by($r->ip())]);
        RateLimiter::for('referrals', fn (Request $r) => Limit::perMinute(60)->by($r->ip()));
        // Signed-in staff and field teams by account (a field team shares one connection); applicants by IP.
        RateLimiter::for('uploads', fn (Request $r) => $r->user() ? Limit::perHour(300)->by('u:'.$r->user()->getAuthIdentifier()) : Limit::perHour(30)->by($r->ip()));
    }
}
