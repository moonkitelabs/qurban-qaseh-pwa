<?php

use Illuminate\Support\Facades\Schedule;

// docs/backend-plan.md §8. Run `php artisan schedule:work` locally; cron on the Droplet (docs/deploy-digitalocean.md).
Schedule::command('bookings:expire')->everyFiveMinutes()->withoutOverlapping();
Schedule::command('payments:reconcile')->everyTenMinutes()->withoutOverlapping();
Schedule::command('programmes:close')->hourly();
Schedule::command('payouts:generate')->monthlyOn(1, '01:00')->onOneServer();
Schedule::command('otp:purge')->dailyAt('03:00');
Schedule::command('agents:prune-rejected')->dailyAt('03:20');
Schedule::command('uploads:prune-applications')->dailyAt('03:30');
Schedule::command('backup:check')->dailyAt('09:00');
