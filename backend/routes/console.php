<?php

use Illuminate\Support\Facades\Schedule;

// docs/backend-plan.md §8. Run `php artisan schedule:work` locally; cron on the Droplet.
Schedule::command('bookings:expire')->everyFiveMinutes()->withoutOverlapping();
Schedule::command('programmes:close')->hourly();
Schedule::command('payments:reconcile')->everyTenMinutes()->withoutOverlapping();
Schedule::command('uploads:prune-applications')->dailyAt('03:30');
