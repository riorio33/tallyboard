<?php

namespace Database\Seeders;

use App\Models\BudgetPeriod;
use App\Models\JobGrouping;
use App\Models\User;
use App\Services\Finance\DemoPortfolio;
use App\Services\Finance\DemoProjectFinanceGateway;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seeds budgets around today's date so the default date range always has something to show.
     * Safe to run repeatedly: it does nothing once budgets exist.
     */
    public function run(DemoProjectFinanceGateway $finance): void
    {
        User::demo();

        if (BudgetPeriod::query()->exists()) {
            return;
        }

        $thisMonth = CarbonImmutable::now()->startOfMonth();
        $stages = [
            ['name' => 'Current stage', 'start' => $thisMonth->subMonths(3), 'end' => $thisMonth->addMonths(6)->endOfMonth()],
            ['name' => 'Next stage', 'start' => $thisMonth->addMonths(7), 'end' => $thisMonth->addMonths(15)->endOfMonth()],
        ];

        foreach (DemoPortfolio::projects() as $project) {
            foreach ($project['jobs'] as $job) {
                // Some jobs are funded generously and some tightly, so the charts show both under- and overspend.
                $headroom = 0.85 + DemoPortfolio::unit("headroom|{$job['number']}") * 0.35;

                foreach ($stages as $stage) {
                    $planned = $finance->plannedCost($job['number'], $stage['start']->addMonth(), $stage['end']);

                    if ($planned <= 0) {
                        continue;
                    }

                    BudgetPeriod::create([
                        'job_number' => $job['number'],
                        'project_number' => $project['number'],
                        'name' => $stage['name'],
                        'start_date' => $stage['start']->toDateString(),
                        'end_date' => $stage['end']->toDateString(),
                        'currency' => 'GBP',
                        'budget_amount' => round($planned * $headroom, -2),
                    ]);
                }
            }

            $disciplines = array_slice($project['jobs'], 1, 2);

            if (count($disciplines) === 2) {
                JobGrouping::create([
                    'group_name' => 'Core engineering',
                    'project_code' => $project['number'],
                    'job_numbers' => array_column($disciplines, 'number'),
                    'budget_mode' => 'aggregated',
                ]);
            }
        }
    }
}
