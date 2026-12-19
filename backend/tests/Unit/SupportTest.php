<?php

use App\Support\ListQuery;
use App\Support\Money;
use Illuminate\Http\Request;

it('formats money and commission like the front end', function () {
    expect(Money::rm(76000))->toBe('760.00')
        ->and(Money::percentOf(76000, 5))->toBe(3800)
        ->and(Money::percentOf(33333, 6.5))->toBe(2167)
        ->and(Money::percentToBp(6.5))->toBe(650)
        ->and(Money::bpToPercent(600))->toBe(6)
        ->and(Money::bpToPercent(650))->toBe(6.5);
});

it('reads paging, sort, search and non-empty filters', function () {
    $q = ListQuery::from(Request::create('/x', 'GET', ['page' => '2', 'per_page' => '500', 'sort' => '-paid_at', 'search' => ' siti ', 'status' => 'dibayar', 'agent' => '']));
    expect($q->page)->toBe(2)
        ->and($q->perPage)->toBe(100)
        ->and($q->sort)->toBe('-paid_at')
        ->and($q->search)->toBe('siti')
        ->and($q->filters)->toBe(['status' => 'dibayar'])
        ->and($q->csv)->toBeFalse();
});
