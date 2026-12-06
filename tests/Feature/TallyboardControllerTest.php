<?php

use App\Models\BudgetPeriod;
use App\Models\JobGrouping;
use Carbon\Carbon;
use Inertia\Testing\AssertableInertia as Assert;

it('signs visitors in as the demo user', function () {
    $this->get(route('tallyboard.index'))->assertOk();

    $this->assertAuthenticated();
    expect(auth()->user()->email)->toBe('demo@example.com');
});

it('renders the dashboard with jobs, a grouping and budget data for a project', function () {
    Carbon::setTestNow('2026-06-15');

    BudgetPeriod::factory()->create([
        'job_number' => '410275-01',
        'project_number' => '410275',
        'start_date' => '2026-03-01',
        'end_date' => '2026-12-31',
        'budget_amount' => 90000,
    ]);
    $grouping = JobGrouping::create([
        'group_name' => 'Core engineering',
        'project_code' => '410275',
        'job_numbers' => ['410275-01', '410275-02'],
    ]);

    $response = $this->get(route('tallyboard.budget-periods.index', [
        'code' => '410275',
        'start' => '2026-03-01',
        'end' => '2026-12-01',
    ]));

    $response->assertInertia(
        fn (Assert $page) => $page
            ->component('Tallyboard')
            ->where('code', '410275')
            ->where('dateRange', ['2026-03-01', '2026-12-01'])
            ->has('jobsAndGroups', 8)
            ->where('jobsAndGroups.0.Shape', 'Total')
            ->where('jobsAndGroups.1.Shape', 'Grouped')
            ->where('jobsAndGroups.1.id', (string) $grouping->id)
            ->where('jobsAndGroups.2.JobNumber', '410275')
            ->where('jobsAndGroups.2.Title', 'Harbourside Library')
            ->has('jobsAndGroups.0.PeriodTotals', 10)
    );

    $totals = collect($response->viewData('page')['props']['jobsAndGroups'][0]['PeriodTotals'])->keyBy('Date');

    // Actuals stop at the current month, the forecast carries on from it, and the budget lands in full.
    expect($totals['May 2026']['SpendCumulative'])->toBeGreaterThan(0)
        ->and($totals['Jun 2026']['SpendCumulative'])->toBeGreaterThan($totals['May 2026']['SpendCumulative'])
        ->and($totals['Jul 2026']['SpendCumulative'])->toBeNull()
        ->and($totals['Dec 2026']['ForecastCumulative'])->toBeGreaterThan($totals['Jun 2026']['SpendCumulative'])
        ->and($totals['Dec 2026']['BudgetCumulative'])->toEqualWithDelta(90000, 0.01);
});

it('renders an empty dashboard for an unknown project', function () {
    $response = $this->get(route('tallyboard.budget-periods.index', [
        'code' => '999999',
        'start' => now()->subMonth()->toDateString(),
        'end' => now()->addMonth()->toDateString(),
    ]));

    $response->assertInertia(
        fn (Assert $page) => $page
            ->component('Tallyboard')
            ->has('jobsAndGroups', 1)
            ->where('jobsAndGroups.0.Shape', 'Total')
    );
});

it('returns empty project search results if query too short', function () {
    $response = $this->getJson(route('tallyboard.search', ['q' => 'ab']));
    $response->assertExactJson([]);
});

it('finds projects by number or by title', function () {
    $this->getJson(route('tallyboard.search', ['q' => '4102']))
        ->assertExactJson([['ProjectNumber' => '410275', 'Title' => 'Harbourside Library']]);

    $this->getJson(route('tallyboard.search', ['q' => 'transit']))
        ->assertExactJson([['ProjectNumber' => '410338', 'Title' => 'Riverbend Transit Interchange']]);

    $this->getJson(route('tallyboard.search', ['q' => 'no such project']))->assertExactJson([]);
});

it('creates a budget period', function () {
    $payload = [
        'job_number' => 'J001',
        'project_number' => 'P001',
        'name' => 'Phase 1',
        'start_date' => now()->toDateString(),
        'end_date' => now()->addMonth()->toDateString(),
        'currency' => 'GBP',
        'budget_amount' => 1000,
    ];

    $response = $this->postJson(route('tallyboard.budget-periods.store'), $payload);

    $response->assertJsonFragment(['message' => 'Budget period created successfully.']);
    $this->assertDatabaseHas('budget_periods', ['job_number' => 'J001', 'project_number' => 'P001']);
});

it('updates a budget period', function () {
    $budget = BudgetPeriod::factory()->create([
        'start_date' => now(),
        'end_date' => now()->addDays(5),
        'budget_amount' => 100,
    ]);

    $payload = [
        'name' => 'Updated budget',
        'start_date' => now()->toDateString(),
        'end_date' => now()->addMonth()->toDateString(),
        'budget_amount' => 200,
    ];

    $response = $this->putJson(route('tallyboard.budget-periods.update', $budget->id), $payload);

    $response->assertJsonFragment(['message' => 'Budget period updated successfully.']);
    $this->assertDatabaseHas('budget_periods', ['id' => $budget->id, 'budget_amount' => 200]);
});

it('deletes a budget period', function () {
    $budget = BudgetPeriod::factory()->create();

    $response = $this->deleteJson(route('tallyboard.budget-periods.destroy', $budget->id));

    $response->assertJsonFragment(['message' => 'Budget period deleted successfully.']);
    $this->assertDatabaseMissing('budget_periods', ['id' => $budget->id]);
});

it('resets grouped budget overrides without affecting member job budgets', function () {
    $grouping = JobGrouping::create([
        'group_name' => 'Combined Group',
        'project_code' => 'P001',
        'job_numbers' => ['J001', 'J002'],
    ]);

    BudgetPeriod::factory()->create([
        'job_number' => '__group__' . $grouping->id,
        'project_number' => 'P001',
        'budget_amount' => 5000,
    ]);

    BudgetPeriod::factory()->create([
        'job_number' => 'J001',
        'project_number' => 'P001',
        'budget_amount' => 1000,
    ]);

    $response = $this->postJson(route('tallyboard.job-groupings.budgets.reset', $grouping->id));

    $response->assertJsonFragment(['message' => 'Job grouping budgets reset successfully.']);
    $this->assertDatabaseMissing('budget_periods', [
        'job_number' => '__group__' . $grouping->id,
        'project_number' => 'P001',
    ]);
    $this->assertDatabaseHas('budget_periods', [
        'job_number' => 'J001',
        'project_number' => 'P001',
        'budget_amount' => 1000,
    ]);
});
