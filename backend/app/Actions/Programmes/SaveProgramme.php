<?php

namespace App\Actions\Programmes;

use App\Exceptions\ApiException;
use App\Models\Implementer;
use App\Models\Package;
use App\Models\Programme;
use App\Services\AuditLogger;
use App\Services\SettingsStore;
use App\Support\Text;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** POST /penganjur/programmes and PUT /penganjur/programmes/{id} (mock: saveProgramme). */
class SaveProgramme
{
    public function __construct(private AuditLogger $audit, private SettingsStore $settings) {}

    public function handle(?string $id, array $input): Programme
    {
        return DB::transaction(function () use ($id, $input) {
            /** @var Collection<int, array{type: string, price_sen: int, quota: int}> $packages */
            $packages = collect((array) $input['packages']);
            $offersGoat = $packages->contains('type', 'kambing');
            $fields = [
                'title' => Text::squish($input['title']),
                'slug' => $input['slug'],
                'country' => Text::squish($input['country']),
                'region' => (string) ($input['region'] ?? ''),
                'description' => (string) $input['description'],
                'cover_label' => (string) ($input['cover_label'] ?? ''),
                'cover_url' => $input['cover_url'] ?? null,
                'highlights' => $input['highlights'] ?? [],
                'gallery' => $input['gallery'] ?? [],
                'partner_note' => (string) ($input['partner_note'] ?? ''),
                'implementer_id' => $input['implementer_id'],
                'slaughter_start' => $input['slaughter_start'],
                'slaughter_end' => $input['slaughter_end'],
                'opens_at' => $input['opens_at'],
                'closes_at' => $input['closes_at'],
                'cattle_quota' => (int) $input['cattle_quota'],
                // goat_quota is 0 when Kambing is not offered (contract §3.3).
                'goat_quota' => $offersGoat ? (int) $input['goat_quota'] : 0,
                'tag_prefix' => $input['tag_prefix'],
                'local_cost_per_cow' => $input['local_cost_per_cow'] ?? null,
                'local_currency' => $input['local_currency'] ?? null,
                'seo_title' => (string) ($input['seo_title'] ?? ''),
                'seo_description' => (string) ($input['seo_description'] ?? ''),
            ];
            $publish = (bool) $input['publish'];

            if ($id === null) {
                /** @var Programme $p */
                $p = Programme::query()->create([...$fields, 'season' => $this->settings->seasonCode(), 'status' => $publish ? 'dibuka' : 'draf']);
                foreach ($packages as $pk) {
                    $p->packages()->create(['type' => $pk['type'], 'price_sen' => $pk['price_sen'], 'quota' => $pk['quota']]);
                }
                $this->audit->record("Cipta program {$p->title}", $publish ? 'Diterbitkan terus' : 'Disimpan sebagai draf', $p);
            } else {
                /** @var Programme $p */
                $p = Programme::query()->lockForUpdate()->findOrFail($id);
                $existing = $p->packages()->lockForUpdate()->get()->keyBy('type');
                // A package with bookings cannot be dropped; close it by setting quota = booked.
                foreach ($existing as $type => $old) {
                    /** @var Package $old */
                    if ($old->sold + $old->held > 0 && ! $packages->contains('type', $type)) {
                        $label = Text::PACKAGE_LABEL[$type];
                        throw ApiException::validation(
                            ['packages' => "{$label} sudah ditempah"],
                            "{$label} sudah ditempah dan tidak boleh dibuang. Tetapkan kuota sama dengan jumlah ditempah (".($old->sold + $old->held).') untuk menutupnya.',
                        );
                    }
                }
                $before = $p->status;
                $status = $publish && $p->status === 'draf' ? 'dibuka' : (! $publish && $p->status === 'dibuka' ? 'draf' : $p->status);
                $p->update([...$fields, 'status' => $status]);
                foreach ($existing as $type => $old) {
                    if (! $packages->contains('type', $type)) {
                        $old->delete();
                    }
                }
                foreach ($packages as $pk) {
                    $p->packages()->updateOrCreate(['type' => $pk['type']], ['price_sen' => $pk['price_sen'], 'quota' => $pk['quota']]);
                }
                $this->audit->record("Kemas kini program {$p->title}", $before !== $p->status ? "Status: {$before} → {$p->status}" : 'Butiran dikemas kini', $p);
            }

            Implementer::query()->find($p->implementer_id)?->programmes()->syncWithoutDetaching([$p->id]);

            return $p->fresh(['packages']) ?? $p;
        });
    }
}
