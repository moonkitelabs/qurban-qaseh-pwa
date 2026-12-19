<?php

use App\Support\Contract\ContractRoutes;

it('reads the endpoints from docs/api-contract.md', function () {
    expect(ContractRoutes::documented())->toContain('POST /bookings', 'GET /status/{}-{}');
});

it('registers no API route that the contract does not list', function () {
    expect(ContractRoutes::undocumented())->toBe([]);
});

it('implements every endpoint in the contract', function () {
    expect(ContractRoutes::missing())->toBe([]);
})->skip(fn () => ! env('CONTRACT_STRICT'), 'Set CONTRACT_STRICT=1 once every phase is built (docs/backend-plan.md §7).');
