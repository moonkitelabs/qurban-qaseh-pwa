<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Daily: ask DigitalOcean for the Managed MySQL cluster's latest backup and email the admins when it is
 * older than 36 hours or cannot be read. Does nothing until DO_API_TOKEN and DO_DATABASE_ID are set.
 */
class CheckBackups extends Command
{
    protected $signature = 'backup:check';

    protected $description = "Alert the admins when the database's latest backup is missing or old";

    public function handle(): int
    {
        $token = (string) config('services.digitalocean.token');
        $id = (string) config('services.digitalocean.database_id');
        if ($token === '' || $id === '') {
            $this->warn('DO_API_TOKEN or DO_DATABASE_ID not set: skipped.');

            return self::SUCCESS;
        }
        try {
            $backups = Http::withToken($token)->timeout(20)->get("https://api.digitalocean.com/v2/databases/{$id}/backups")->throw()->json('backups') ?? [];
            $latest = null;
            foreach ((array) $backups as $b) {
                $at = Carbon::parse((string) ($b['created_at'] ?? ''));
                $latest = $latest === null || $at->gt($latest) ? $at : $latest;
            }
            $problem = $latest === null ? 'Tiada sandaran ditemui.' : ($latest->lt(now()->subHours(36)) ? 'Sandaran terakhir pada '.$latest->setTimezone(config('app.timezone'))->format('d/m/Y H:i').'.' : null);
        } catch (Throwable $e) {
            $problem = 'Semakan sandaran gagal: '.class_basename($e).'.';
        }
        if ($problem === null) {
            $this->info('Latest backup: '.$latest?->toIso8601String());

            return self::SUCCESS;
        }
        Log::warning('backup.check', ['problem' => $problem]);
        foreach (User::query()->where('role', 'admin')->where('is_active', true)->pluck('email') as $email) {
            Mail::raw("Amaran sandaran pangkalan data Korban Kasih: {$problem}\n\nSemak di DigitalOcean → Databases → Backups.", fn ($m) => $m->to($email)->subject('Amaran sandaran pangkalan data'));
        }
        $this->error($problem);

        return self::FAILURE;
    }
}
