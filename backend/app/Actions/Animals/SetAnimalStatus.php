<?php

namespace App\Actions\Animals;

use App\Exceptions\ApiException;
use App\Models\Animal;
use App\Models\Booking;
use App\Models\StatusEvent;
use App\Services\AuditLogger;
use App\Services\BookingMailer;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Forward only: mengisi → penuh → disembelih → diagihkan (Penganjur and Pelaksana). Payers are emailed on slaughter. */
class SetAnimalStatus
{
    public const ORDER = ['mengisi', 'penuh', 'disembelih', 'diagihkan'];

    public const LABEL = ['mengisi' => 'Mengisi', 'penuh' => 'Penuh', 'disembelih' => 'Disembelih', 'diagihkan' => 'Diagihkan'];

    public function __construct(private AuditLogger $audit, private BookingMailer $mailer) {}

    public function handle(Animal $animal, string $status, string $actor, string $notForward = 'Status hanya boleh bergerak ke hadapan.'): Animal
    {
        if (! in_array($status, self::ORDER, true)) {
            throw ApiException::validation(['status' => 'Status tidak sah']);
        }
        $a = DB::transaction(function () use ($animal, $status, $actor, $notForward) {
            /** @var Animal $a */
            $a = Animal::query()->lockForUpdate()->findOrFail($animal->id);
            if (array_search($status, self::ORDER, true) <= array_search($a->status, self::ORDER, true)) {
                throw ApiException::conflict($notForward);
            }
            $before = $a->status;
            $a->update(['status' => $status]);
            StatusEvent::query()->create(['subject_type' => 'animal', 'subject_id' => $a->tag, 'status' => $status, 'actor' => $actor, 'at' => now()]);
            $this->audit->record("Kemas kini status haiwan {$a->tag}", self::LABEL[$before].' → '.self::LABEL[$status], $a);

            return $a;
        });
        if ($status === 'disembelih') {
            foreach (self::bookingsOn($a) as $b) {
                $this->mailer->slaughtered($b, $a);
            }
        }

        return $a;
    }

    /** Paid bookings with a name on the animal. @return \Illuminate\Support\Collection<int, Booking> */
    public static function bookingsOn(Animal $a): Collection
    {
        return Booking::query()->where('status', 'dibayar')->whereHas('participants', fn ($q) => $q->where('animal_id', $a->id))->get();
    }
}
