<?php

namespace App\Console\Commands;

use App\Models\AgentPage;
use App\Models\Upload;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/** Daily: delete applicant uploads older than 30 days that no application page refers to. */
class PruneApplicationUploads extends Command
{
    protected $signature = 'uploads:prune-applications';

    protected $description = 'Delete unused applicant uploads older than 30 days';

    public function handle(): int
    {
        $pages = AgentPage::query()->get(['published', 'draft'])->map(fn ($p) => json_encode([$p->published, $p->draft]))->implode(' ');
        $n = 0;
        Upload::query()->where('visibility', 'private')->whereNull('owner_id')->where('created_at', '<', now()->subDays(30))->each(function (Upload $u) use ($pages, &$n) {
            if (str_contains($pages, $u->id)) {
                return;
            }
            Storage::disk($u->disk)->delete($u->path);
            $u->delete();
            $n++;
        });
        $this->info("{$n} deleted");

        return self::SUCCESS;
    }
}
