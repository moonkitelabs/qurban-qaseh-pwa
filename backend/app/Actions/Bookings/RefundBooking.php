<?php

namespace App\Actions\Bookings;

use App\Exceptions\ApiException;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\BookingParticipant;
use App\Models\Commission;
use App\Models\Package;
use App\Models\Programme;
use App\Models\StatusEvent;
use App\Services\AuditLogger;
use App\Support\Actor;
use Illuminate\Support\Facades\DB;

/** Manual bank refund (§3.8): only `dibayar`, only before slaughter. Releases shares and quota, reverses commission. */
class RefundBooking
{
    public function __construct(private AuditLogger $audit) {}

    public function handle(string $ref, string $reason): Booking
    {
        $reason = trim($reason);
        if ($reason === '') {
            throw ApiException::validation(['reason' => 'Wajib'], 'Nyatakan sebab pulangan.');
        }

        return DB::transaction(function () use ($ref, $reason) {
            $b = Booking::query()->lockForUpdate()->find(strtoupper($ref));
            if (! $b) {
                throw ApiException::notFound('Tempahan tidak dijumpai.');
            }
            Programme::query()->lockForUpdate()->findOrFail($b->programme_id);
            if ($b->status !== 'dibayar') {
                throw ApiException::conflict('Hanya tempahan yang telah dibayar boleh dipulangkan.');
            }
            $parts = $b->participants()->get();
            $animals = Animal::query()->whereIn('id', $parts->pluck('animal_id')->filter()->unique())->lockForUpdate()->get();
            if ($animals->contains(fn (Animal $a) => in_array($a->status, ['disembelih', 'diagihkan'], true))) {
                throw ApiException::conflict('Haiwan telah disembelih. Pulangan bayaran tidak boleh dibuat melalui sistem.');
            }
            foreach ($parts as $p) {
                $p->update(['animal_id' => null, 'share_no' => null]);
            }
            foreach ($animals as $a) {
                $a->shares_filled = BookingParticipant::query()->where('animal_id', $a->id)->count();
                $a->status = $a->type === 'lembu' ? 'mengisi' : ($a->shares_filled > 0 ? 'penuh' : 'mengisi');
                $a->save();
            }
            Package::query()->where('programme_id', $b->programme_id)->where('type', $b->package_type)->lockForUpdate()->first()
                ?->decrement('sold', $b->quantity);
            $b->update(['status' => 'dipulangkan', 'refunded_at' => now(), 'refund_reason' => $reason]);
            $c = Commission::query()->where('booking_ref', $b->ref)->first();
            $c?->update(['status' => 'ditarik_balik']);
            StatusEvent::query()->create(['subject_type' => 'booking', 'subject_id' => $b->ref, 'status' => 'dipulangkan', 'actor' => Actor::name(), 'note' => $reason, 'at' => now()]);
            $this->audit->record("Pulangan bayaran {$b->ref}", $reason.($c ? " · komisen {$b->agent_code} ditarik balik" : ''), $b);

            return $b;
        });
    }
}
