<?php

namespace App\Services\Finance;

use App\Contracts\ProjectFinanceGateway;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * Stands in for the finance system of record. Figures are generated from the
 * fictional portfolio and are stable for a given month, so no network access
 * or stored financial data is needed.
 */
final class DemoProjectFinanceGateway implements ProjectFinanceGateway
{
    private const MAX_MONTHS = 240;

    private const WEEKS_PER_PERIOD = 4;

    public function searchProjects(string $term, int $limit = 10): array
    {
        $needle = mb_strtolower(trim($term));

        if ($needle === '') {
            return [];
        }

        $matches = array_filter(
            DemoPortfolio::summaries(),
            fn (array $project) => str_contains($project['ProjectNumber'], $needle)
                || str_contains(mb_strtolower($project['Title']), $needle)
        );

        return array_slice(array_values($matches), 0, $limit);
    }

    public function jobsWithCumulativeFinancials(string $projectNumber, int $fromPeriod, int $toPeriod): array
    {
        return $this->jobsWithActuals($projectNumber, $fromPeriod, $toPeriod, 'CumulativeActuals', cumulative: true);
    }

    public function jobsWithPeriodFinancials(string $projectNumber, int $fromPeriod, int $toPeriod): array
    {
        return $this->jobsWithActuals($projectNumber, $fromPeriod, $toPeriod, 'PeriodActuals', cumulative: false);
    }

    public function forecastTimesheets(string $projectNumber, int $fromPeriod, int $toPeriod): array
    {
        $project = DemoPortfolio::find($projectNumber);

        if ($project === null) {
            return [];
        }

        $currentMonth = $this->currentMonth();
        $firstMonth = max($this->monthFromPeriod($fromPeriod), $currentMonth, $this->startMonth($project));
        $lastMonth = min($this->monthFromPeriod($toPeriod), $firstMonth + self::MAX_MONTHS);
        $rows = [];

        foreach ($project['jobs'] as $job) {
            foreach ($this->team($job['number']) as $member) {
                for ($month = $firstMonth; $month <= $lastMonth; $month++) {
                    $hours = $this->plannedHours($project, $job['number'], $member, $month);

                    if ($month === $currentMonth) {
                        $hours *= 1 - $this->elapsedShareOfCurrentMonth();
                    }

                    for ($week = 0; $week < self::WEEKS_PER_PERIOD; $week++) {
                        $rows[] = [
                            'JobNumber' => $job['number'],
                            'FinancialPeriod' => $this->periodFromMonth($month),
                            'ForecastHours' => round($hours / self::WEEKS_PER_PERIOD, 2),
                            'StaffId' => $member['id'],
                            'StaffName' => $member['name'],
                            'StaffGroupCode' => $member['group'],
                            'StaffCentreCode' => $member['centre'],
                            'GradeLevel' => str_pad((string) $member['grade'], 2, '0', STR_PAD_LEFT),
                        ];
                    }
                }
            }
        }

        return $rows;
    }

    public function staffRates(array $staffIds): array
    {
        $wanted = array_map('intval', $staffIds);

        return array_values(array_map(
            fn (array $person) => [
                'StaffId' => $person['id'],
                'StandardCostRate' => $person['rate'],
                'OverheadRate' => $person['overhead'],
                'StaffName' => $person['name'],
            ],
            array_filter(DemoPortfolio::staff(), fn (array $person) => in_array($person['id'], $wanted, true))
        ));
    }

    public function centreRates(array $groupCodes, array $centreCodes, array $grades): array
    {
        $rows = [];

        foreach (DemoPortfolio::centres() as $centre) {
            if (! in_array($centre['group'], $groupCodes, true) || ! in_array($centre['centre'], $centreCodes, true)) {
                continue;
            }

            foreach ($grades as $grade) {
                $level = (int) preg_replace('/\D+/', '', (string) $grade);

                if ($level < 1) {
                    continue;
                }

                foreach (['EMPLOYEE' => DemoPortfolio::centreEmployeeRate($level), 'AGENCY' => DemoPortfolio::centreAgencyRate($level)] as $staffType => $rate) {
                    $rows[] = [
                        'GroupCode' => $centre['group'],
                        'CentreCode' => $centre['centre'],
                        'Grade' => 'G'.$level,
                        'StaffType' => $staffType,
                        'StandardCostRate' => $rate,
                        'ValidFrom' => '2020-04-01',
                        'ValidTo' => null,
                    ];
                }
            }
        }

        return $rows;
    }

    public function centreOverheads(array $centreCodes): array
    {
        return array_values(array_map(
            fn (array $centre) => [
                'CentreCode' => $centre['centre'],
                'FinancialPeriod' => 202001,
                'FinancialPeriodTo' => null,
                'Productive' => 1,
                'Location' => 'Home',
                'OverheadRecoveryRate' => $centre['overhead'],
            ],
            array_filter(DemoPortfolio::centres(), fn (array $centre) => in_array($centre['centre'], $centreCodes, true))
        ));
    }

    /**
     * What a job is expected to cost between two months inclusive, ignoring the
     * month-to-month variation in actuals. Used to seed believable budgets.
     */
    public function plannedCost(string $jobNumber, CarbonInterface $from, CarbonInterface $to): float
    {
        $project = DemoPortfolio::find(preg_replace('/-\d+$/', '', $jobNumber));

        if ($project === null) {
            return 0.0;
        }

        $firstMonth = max($this->monthFromDate($from), $this->startMonth($project));
        $lastMonth = min($this->monthFromDate($to), $firstMonth + self::MAX_MONTHS);
        $total = 0.0;

        for ($month = $firstMonth; $month <= $lastMonth; $month++) {
            foreach ($this->team($jobNumber) as $member) {
                $hours = $this->plannedHours($project, $jobNumber, $member, $month);
                $total += $hours * $member['rate'] * (1 + $member['overhead']);
            }
        }

        return round($total, 2);
    }

    private function jobsWithActuals(string $projectNumber, int $fromPeriod, int $toPeriod, string $key, bool $cumulative): array
    {
        $project = DemoPortfolio::find($projectNumber);

        if ($project === null) {
            return [];
        }

        $startMonth = $this->startMonth($project);
        $firstMonth = max($this->monthFromPeriod($fromPeriod), $startMonth);
        $lastMonth = min($this->monthFromPeriod($toPeriod), $this->currentMonth());

        return array_map(function (array $job) use ($project, $startMonth, $firstMonth, $lastMonth, $key, $cumulative) {
            $rows = [];
            $running = array_fill_keys(['StaffCost', 'ExpensesBilled', 'FeesBilled', 'Overheads', 'ExpensesSpent'], 0.0);

            for ($month = $cumulative ? $startMonth : $firstMonth; $month <= $lastMonth; $month++) {
                $actuals = $this->actuals($project, $job['number'], $month);

                if ($cumulative) {
                    foreach ($running as $field => $sum) {
                        $running[$field] = round($sum + $actuals[$field], 2);
                    }
                    $actuals = $running;
                    $actuals['CashFlow'] = round(
                        $running['FeesBilled'] - $running['StaffCost'] - $running['Overheads'] - $running['ExpensesSpent'],
                        2
                    );
                }

                if ($month >= $firstMonth) {
                    $rows[] = ['FinancialPeriod' => $this->periodFromMonth($month)] + $actuals;
                }
            }

            return [
                'JobNumber' => $job['number'],
                'Title' => $job['title'],
                'ProjectNumber' => $project['number'],
                $key => $rows,
            ];
        }, $project['jobs']);
    }

    /**
     * @return array{StaffCost: float, ExpensesBilled: float, FeesBilled: float, Overheads: float, ExpensesSpent: float}
     */
    private function actuals(array $project, string $jobNumber, int $month): array
    {
        $share = $month === $this->currentMonth() ? $this->elapsedShareOfCurrentMonth() : 1.0;
        $salary = 0.0;
        $overheads = 0.0;

        foreach ($this->team($jobNumber) as $member) {
            $variation = 0.88 + DemoPortfolio::unit("actual|$jobNumber|{$member['id']}|$month") * 0.24;
            $cost = $this->plannedHours($project, $jobNumber, $member, $month) * $variation * $share * $member['rate'];
            $salary += $cost;
            $overheads += $cost * $member['overhead'];
        }

        $expenses = $salary * (0.03 + DemoPortfolio::unit("expenses|$jobNumber|$month") * 0.05);
        $margin = 1.06 + DemoPortfolio::unit("margin|$jobNumber") * 0.16;
        $fees = ($salary + $overheads) * $margin * (0.75 + DemoPortfolio::unit("fees|$jobNumber|$month") * 0.5);

        return [
            'StaffCost' => round($salary, 2),
            'ExpensesBilled' => round($expenses, 2),
            'FeesBilled' => round($fees, 2),
            'Overheads' => round($overheads, 2),
            'ExpensesSpent' => round($expenses, 2),
        ];
    }

    /**
     * Named staff plus, on some jobs, an unassigned resource costed at centre rates.
     *
     * @return list<array{id: int, name: string, grade: int, group: string, centre: string, rate: float, overhead: float, hours: float}>
     */
    private function team(string $jobNumber): array
    {
        $staff = DemoPortfolio::staff();
        $size = 2 + (int) floor(DemoPortfolio::unit("team|$jobNumber") * 4);
        $offset = (int) floor(DemoPortfolio::unit("offset|$jobNumber") * count($staff));
        $team = [];

        for ($i = 0; $i < $size; $i++) {
            $person = $staff[($offset + $i * 5) % count($staff)];
            $team[] = $person + ['hours' => 24 + DemoPortfolio::unit("hours|$jobNumber|{$person['id']}") * 90];
        }

        if (DemoPortfolio::unit("unassigned|$jobNumber") < 0.5) {
            $centres = DemoPortfolio::centres();
            $centre = $centres[(int) floor(DemoPortfolio::unit("centre|$jobNumber") * count($centres))];
            $grade = 4 + (int) floor(DemoPortfolio::unit("grade|$jobNumber") * 3);

            $team[] = [
                'id' => -100 - $grade,
                'name' => "Unassigned Engineer (Grade $grade)",
                'grade' => $grade,
                'group' => $centre['group'],
                'centre' => $centre['centre'],
                'rate' => DemoPortfolio::centreEmployeeRate($grade),
                'overhead' => $centre['overhead'],
                'hours' => 40 + DemoPortfolio::unit("hours|$jobNumber|unassigned") * 60,
            ];
        }

        return $team;
    }

    private function plannedHours(array $project, string $jobNumber, array $member, int $month): float
    {
        $monthsRunning = $month - $this->startMonth($project);

        if ($monthsRunning < 0) {
            return 0.0;
        }

        $rampUp = min(1.0, ($monthsRunning + 1) / 4);
        $phase = DemoPortfolio::unit("phase|$jobNumber") * 14;
        $workload = 1 + 0.3 * sin(2 * M_PI * ($month + $phase) / 14);

        return $member['hours'] * $rampUp * $workload;
    }

    private function startMonth(array $project): int
    {
        return $this->monthFromDate(CarbonImmutable::parse($project['start'].'-01'));
    }

    private function currentMonth(): int
    {
        return $this->monthFromDate(CarbonImmutable::now());
    }

    private function elapsedShareOfCurrentMonth(): float
    {
        $now = CarbonImmutable::now();

        return $now->day / $now->daysInMonth;
    }

    /**
     * Months are counted from year zero so that ranges can be walked with plain integers.
     */
    private function monthFromDate(CarbonInterface $date): int
    {
        return $date->year * 12 + $date->month - 1;
    }

    private function monthFromPeriod(int $period): int
    {
        $financialYear = intdiv($period, 100);
        $financialMonth = $period % 100;
        $calendarMonth = $financialMonth <= 9 ? $financialMonth + 3 : $financialMonth - 9;
        $calendarYear = $financialMonth <= 9 ? $financialYear : $financialYear + 1;

        return $calendarYear * 12 + $calendarMonth - 1;
    }

    private function periodFromMonth(int $month): int
    {
        $calendarYear = intdiv($month, 12);
        $calendarMonth = $month % 12 + 1;
        $financialYear = $calendarMonth >= 4 ? $calendarYear : $calendarYear - 1;
        $financialMonth = $calendarMonth >= 4 ? $calendarMonth - 3 : $calendarMonth + 9;

        return $financialYear * 100 + $financialMonth;
    }
}
