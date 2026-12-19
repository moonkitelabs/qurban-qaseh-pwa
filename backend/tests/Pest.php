<?php

use App\Models\Agent;
use App\Models\Implementer;
use App\Models\Programme;
use App\Models\User;
use App\Support\AgentPageRules;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

pest()->extend(TestCase::class)->use(RefreshDatabase::class)->in('Feature');
pest()->extend(TestCase::class)->in('Unit');

// ---------- fixtures shared by the feature tests ----------

function makeAgent(string $code = 'KGS01', string $status = 'aktif'): Agent
{
    return Agent::query()->create([
        'code' => $code, 'org_type' => 'koperasi', 'org_name' => "Koperasi {$code}", 'registration_no' => 'X1', 'state' => 'Selangor',
        'est_members' => 100, 'contact_name' => 'Puan Ujian', 'contact_position' => 'Setiausaha', 'contact_phone' => '0123456789',
        'contact_email' => strtolower($code).'@example.com', 'bank_name' => 'Maybank', 'bank_account' => '123456789012', 'bank_account_last4' => '9012',
        'bank_account_holder' => "Koperasi {$code}", 'status' => $status, 'applied_at' => now()->subMonth(), 'approved_at' => now()->subWeeks(3),
    ]);
}

function makeImplementer(string $id = 'imp-td'): Implementer
{
    return Implementer::query()->firstOrCreate(['id' => $id], [
        'name' => 'Rakan Chad', 'country' => 'Chad', 'contact_name' => 'Mahamat', 'contact_email' => 'field@example.com', 'contact_phone' => '+235000',
    ]);
}

/** @param array<string, array{0: int, 1: int}> $packages type => [price_sen, quota] */
function makeProgramme(array $attrs = [], array $packages = ['bahagian_lembu' => [76000, 70], 'seekor_lembu' => [520000, 5]]): Programme
{
    $imp = makeImplementer();
    /** @var Programme $p */
    $p = Programme::query()->create([
        'id' => $attrs['id'] ?? null, 'slug' => 'chad-2027', 'title' => 'Korban Chad 2027', 'country' => 'Chad', 'region' => "N'Djamena",
        'description' => 'Program korban di Chad.', 'cover_label' => 'Chad', 'highlights' => [], 'gallery' => [], 'partner_note' => '',
        'implementer_id' => $imp->id, 'season' => '1448H', 'slaughter_start' => '2027-05-16', 'slaughter_end' => '2027-05-19',
        'opens_at' => now()->subMonth(), 'closes_at' => now()->addMonths(4), 'cattle_quota' => 80, 'goat_quota' => 0,
        'tag_prefix' => 'C-', 'status' => 'dibuka', ...array_diff_key($attrs, ['id' => 1]),
    ]);
    foreach ($packages as $type => [$price, $quota]) {
        $p->packages()->create(['type' => $type, 'price_sen' => $price, 'quota' => $quota]);
    }
    $imp->programmes()->syncWithoutDetaching([$p->id]);

    return $p->load('packages');
}

function tokenFor(string $role, array $attrs = []): string
{
    $user = User::factory()->role($role)->create($attrs);

    return $user->createToken('t', [$role])->plainTextToken;
}

function bookingInput(array $over = []): array
{
    $base = [
        'programme_slug' => 'chad-2027', 'package_type' => 'bahagian_lembu', 'quantity' => 2,
        'participants' => ['Ahmad bin Ali', 'Aminah binti Abu'],
        'payer' => ['name' => 'Siti Aminah binti Omar', 'email' => 'Siti@Example.com', 'email_confirmation' => 'siti@example.com', 'phone' => '012-345 6789'],
        'marketing_consent' => true, 'payment_method' => 'FPX', 'referral_code' => null, 'wakalah_accepted' => true,
    ];
    $payer = array_replace($base['payer'], $over['payer'] ?? []);

    return [...array_replace($base, $over), 'payer' => $payer];
}

/** Book through the API and pay through the mock gateway; returns the ref. */
function bookAndPay(TestCase $t, array $over = [], string $outcome = 'berjaya'): string
{
    $ref = $t->postJson('/api/bookings', bookingInput($over))->assertCreated()->json('data.ref');
    $t->postJson("/api/gateway/mock/bills/{$ref}/simulate", ['ref' => $ref, 'outcome' => $outcome, 'method' => 'FPX', 'bank' => 'Maybank2u'])->assertOk();

    return $ref;
}

function names(int $n, string $prefix = 'Peserta'): array
{
    return array_map(fn ($i) => "{$prefix} Nombor {$i}", range(1, $n));
}

/** AgentPageContent in snake_case with the required fields filled. */
function pageContent(array $over = []): array
{
    return [...AgentPageRules::empty(), 'logo_url' => 'https://cdn.example/logo.png', 'tagline' => 'Koperasi warga pendidik Selangor', ...$over];
}

function agentToken(Agent $a): string
{
    return tokenFor('agen', ['agent_id' => $a->id, 'email' => strtolower($a->code).'.login@example.com']);
}
