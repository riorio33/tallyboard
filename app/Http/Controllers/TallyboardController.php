<?php

namespace App\Http\Controllers;

use App\Contracts\ProjectFinanceGateway;
use App\Models\BudgetPeriod;
use App\Models\JobGrouping;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Illuminate\Support\Facades\Log;

class TallyboardController extends Controller
{
    private const GROUP_BUDGET_PREFIX = '__group__';

    private ProjectFinanceGateway $finance;

    public function __construct(ProjectFinanceGateway $finance)
    {
        $this->finance = $finance;
    }

    // Search for projects
    public function searchForProjects(Request $request)
    {
        $term = $request->query('q');

        if (!is_string($term) || strlen($term) < 3) {
            return response()->json([]);
        }

        return response()->json($this->finance->searchProjects($term, 10));
    }

    // Main index
    public function getBudgetPeriods(Request $request, $code = null)
    {
        $start = $request->query('start');
        $end = $request->query('end');
        $jobsAndGroups = [];
        $currentDate = \Carbon\Carbon::now()->format('Ymd');
        $currentFinancialPeriod = $this->convertDateToFinancialPeriod($currentDate);

        Log::debug('TallyboardController index called with code: ' . $code);

        if ($code && $start && $end) {
            $startPeriod = $this->convertDateToFinancialPeriod($start);
            $endPeriod = $this->convertDateToFinancialPeriod($end);

            $CumulativeActuals = $this->finance->jobsWithCumulativeFinancials((string) $code, $startPeriod, $endPeriod);

            $PeriodActuals = $this->finance->jobsWithPeriodFinancials((string) $code, $startPeriod, $endPeriod);

            $PlannedHours = $this->finance->forecastTimesheets((string) $code, $currentFinancialPeriod, $endPeriod);

            // Generic staff (typically negative StaffId values) are costed using centre standard and overhead rates.

            $staffMembers = $this->getAllUniqueStaffMembers($PlannedHours);
            $genericStaffMembers = $this->getAllUniqueGenericStaffMembers($PlannedHours);

            $StaffRates = !empty($staffMembers)
                ? $this->finance->staffRates(array_column($staffMembers, 'StaffId'))
                : [];

            $genericGroupCodes = array_values(array_unique(array_filter(array_map(
                fn($staff) => (string) ($staff['StaffGroupCode'] ?? ''),
                $genericStaffMembers
            ))));
            $genericCentreCodes = array_values(array_unique(array_filter(array_map(
                fn($staff) => $this->normalizeCentreCode((string) ($staff['StaffCentreCode'] ?? '')),
                $genericStaffMembers
            ))));
            $genericGrades = array_values(array_unique(array_filter(array_map(
                fn($staff) => $this->normalizeGrade((string) ($staff['GradeLevel'] ?? '')),
                $genericStaffMembers
            ))));

            $CentreRates = !empty($genericGroupCodes) && !empty($genericCentreCodes) && !empty($genericGrades)
                ? $this->finance->centreRates($genericGroupCodes, $genericCentreCodes, $genericGrades)
                : [];

            $CentreOverheads = !empty($genericCentreCodes)
                ? $this->finance->centreOverheads($genericCentreCodes)
                : [];

            $JobBudgetSpans = BudgetPeriod::where('project_number', $code)
                ->whereDate('start_date', '<=', $end)
                ->whereDate('end_date', '>=', $start)
                ->orderBy('job_number')
                ->get()
                ->groupBy(fn($budgetSpan) => (string) $budgetSpan->job_number)
                ->map(fn($spans) => $spans->values()->toArray())
                ->all();
            $JobBudgetSpans = is_array($JobBudgetSpans) ? $JobBudgetSpans : [];
            // grouped custom budger spans are being returned here

            $JobGroupings = JobGrouping::where('project_code', $code)
                ->get()
                ->map(fn($group) => [
                    'id' => (string) $group->id,
                    'group_name' => $group->group_name,
                    'job_numbers' => $group->job_numbers,
                    'budget_mode' => in_array($group->budget_mode, ['aggregated', 'custom'], true)
                        ? $group->budget_mode
                        : 'aggregated',
                ])
                ->values()
                ->toArray();
            $JobGroupings = is_array($JobGroupings) ? $JobGroupings : [];

            $jobsAndGroups = $this->buildDataObject(
                CumulativeActuals: $CumulativeActuals,
                PeriodActuals: $PeriodActuals,
                JobBudgetSpans: $JobBudgetSpans,
                JobGroupings: $JobGroupings,
                PlannedHours: $PlannedHours,
                StaffRates: is_array($StaffRates) ? $StaffRates : [],
                CentreRates: is_array($CentreRates) ? $CentreRates : [],
                CentreOverheads: is_array($CentreOverheads) ? $CentreOverheads : [],
                projectCode: (string) $code,
                startDate: (string) $start,
                endDate: (string) $end,
            );
        }

        return Inertia::render('Tallyboard', [
            'code' => $code,
            'dateRange' => [$start, $end],
            'jobsAndGroups' => $jobsAndGroups,
        ]);
    }

    // Create a budget period
    public function createBudgetPeriod(Request $request)
    {
        $validated = $request->validate([
            'job_number' => 'required|string',
            'project_number' => 'required|string',
            'name' => 'required|string',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after:start_date',
            'currency' => 'required|string|max:3',
            'budget_amount' => 'required|numeric|min:0.01',
        ]);

        $budget = BudgetPeriod::create($validated);

        // Fetch all budgets for this project
        $allBudgets = BudgetPeriod::where('project_number', $budget->project_number)
            ->orderBy('start_date')
            ->get();

        if ($request->wantsJson()) {
            return response()->json([
                'message' => 'Budget period created successfully.',
                'budgets' => $allBudgets, // return full list
            ]);
        }

        return redirect()->back()->with('success', 'Budget period created.');
    }


    // Update a budget period
    public function updateBudgetPeriod(Request $request, $id)
    {
        $budget = BudgetPeriod::findOrFail($id);

        $validated = $request->validate([
            'start_date' => 'required|date',
            'end_date' => 'required|date|after:start_date',
            'budget_amount' => 'required|numeric|min:0.01',
            'name' => 'required|string',
        ]);

        $budget->update($validated);

        if ($request->wantsJson()) {
            return response()->json([
                'message' => 'Budget period updated successfully.',
                'budget' => $budget,
            ]);
        }

        return redirect()->back()->with('success', 'Budget period updated.');
    }

    // Delete a budget period
    public function deleteBudgetPeriod(Request $request, $id)
    {
        $budget = BudgetPeriod::findOrFail($id);
        $budget->delete();

        if ($request->wantsJson()) {
            return response()->json([
                'message' => 'Budget period deleted successfully.',
            ]);
        }

        return redirect()->back()->with('success', 'Budget period deleted.');
    }

    public function getJobGroupings($code)
    {
        // Always filter by project_code (required param)
        return JobGrouping::where('project_code', $code)->get();
    }

    public function createJobGrouping(Request $request)
    {
        Log::info('Incoming JobGrouping request', $request->all());

        $validated = $request->validate([
            'group_name' => 'required|string|max:255',
            'project_code' => 'required|string',
            'job_numbers' => 'required|array|min:2',
            'budget_mode' => 'required|in:aggregated,custom',
        ]);

        Log::info('Validated JobGrouping data', $validated);

        $grouping = JobGrouping::create($validated);

        Log::info('Created JobGrouping', ['id' => $grouping->id]);

        return redirect()->back()->with('success', 'Job grouping created successfully.');
    }


    public function updateJobGrouping(Request $request, $id)
    {
        $validated = $request->validate([
            'group_name' => 'sometimes|required|string|max:255',
            'job_numbers' => 'sometimes|required|array|min:2',
            'budget_mode' => 'required|in:aggregated,custom',
        ]);

        $grouping = JobGrouping::findOrFail($id);
        $grouping->update($validated);

        return redirect()->back()->with('success', 'Job grouping updated successfully.');
    }

    public function deleteJobGrouping($id)
    {
        $grouping = JobGrouping::findOrFail($id);

        BudgetPeriod::where('project_number', (string) $grouping->project_code)
            ->where('job_number', $this->makeGroupBudgetJobNumber((string) $grouping->id))
            ->delete();

        $grouping->delete();

        return redirect()->back()->with('success', 'Job grouping deleted successfully.');
    }

    public function resetJobGroupingBudgets(Request $request, $id)
    {
        $grouping = JobGrouping::findOrFail($id);

        BudgetPeriod::where('project_number', (string) $grouping->project_code)
            ->where('job_number', $this->makeGroupBudgetJobNumber((string) $grouping->id))
            ->delete();

        $grouping->update([
            'budget_mode' => 'aggregated',
        ]);

        if ($request->wantsJson()) {
            return response()->json([
                'message' => 'Job grouping budgets reset successfully.',
            ]);
        }
        return redirect()->back()->with('success', 'Job grouping budgets reset successfully.');
    }

    private function getAllUniqueStaffMembers(array $forecastData)
    {
        return collect($forecastData)
            ->filter(fn($entry) => !$this->isGenericStaffId($entry['StaffId'] ?? null))
            ->map(fn($entry) => ['StaffId' => $entry['StaffId'], 'StaffName' => $entry['StaffName']])
            ->unique()
            ->values()
            ->toArray();
    }

    private function getAllUniqueGenericStaffMembers(array $forecastData)
    {
        return collect($forecastData)
            ->filter(fn($entry) => $this->isGenericStaffId($entry['StaffId'] ?? null))
            ->map(fn($entry) => ['StaffId' => $entry['StaffId'], 'StaffName' => $entry['StaffName'], 'StaffGroupCode' => $entry['StaffGroupCode'], 'StaffCentreCode' => $entry['StaffCentreCode'], 'GradeLevel' => $entry['GradeLevel']])
            ->unique()
            ->values()
            ->toArray();
    }

    private function calculateForecastCostByJobAndPeriod(
        array $plannedHoursData,
        array $staffRatesData,
        array $centreRatesData,
        array $centreOverheadsData
    ): array {

        $ratesByStaffId = collect($staffRatesData)
            ->keyBy('StaffId')
            ->map(fn($rate) => (float) ($rate['StandardCostRate'] ?? 0) * (1 + (float) ($rate['OverheadRate'] ?? 0)));

        $centreRatesByKey = collect($centreRatesData)
            ->filter(
                fn($rate) =>
                isset($rate['GroupCode'], $rate['CentreCode'], $rate['Grade']) &&
                    in_array(strtoupper((string) ($rate['StaffType'] ?? '')), ['EMPLOYEE', 'AGENCY'], true)
            )
            ->groupBy(fn($rate) => $this->makeCentreStandardRateKey(
                (string) $rate['GroupCode'],
                (string) $rate['CentreCode'],
                (string) $rate['Grade'],
                (string) $rate['StaffType']
            ))
            ->map(
                fn($rates) => $rates
                    ->sortByDesc(fn($rate) => (string) ($rate['ValidFrom'] ?? ''))
                    ->values()
                    ->toArray()
            );

        $centreOverheadsByCentre = collect($centreOverheadsData)
            ->filter(fn($rate) => isset($rate['CentreCode']))
            ->groupBy(fn($rate) => $this->normalizeCentreCode((string) $rate['CentreCode']))
            ->map(fn($rates) => $rates->values()->toArray());

        $data = collect($plannedHoursData)
            ->groupBy('JobNumber')
            ->map(function ($jobEntries) use ($ratesByStaffId, $centreRatesByKey, $centreOverheadsByCentre) {
                return $jobEntries
                    ->groupBy('FinancialPeriod')
                    ->map(function ($periodEntries) use ($ratesByStaffId, $centreRatesByKey, $centreOverheadsByCentre) {
                        return $periodEntries->sum(function ($entry) use ($ratesByStaffId, $centreRatesByKey, $centreOverheadsByCentre) {
                            $staffId = $entry['StaffId'] ?? null;
                            $forecastHours = (float) ($entry['ForecastHours'] ?? 0);
                            $hourlyRate = 0.0;

                            if ($this->isGenericStaffId($staffId)) {
                                $groupCode = (string) ($entry['StaffGroupCode'] ?? '');
                                $centreCode = $this->normalizeCentreCode((string) ($entry['StaffCentreCode'] ?? ''));
                                $grade = $this->normalizeGrade((string) ($entry['GradeLevel'] ?? ''));
                                $financialPeriod = isset($entry['FinancialPeriod']) ? (int) $entry['FinancialPeriod'] : null;

                                if ($groupCode !== '' && $centreCode !== '' && $grade !== '') {
                                    $standardRate = $this->resolveCentreStandardCostRate(
                                        $centreRatesByKey,
                                        $groupCode,
                                        $centreCode,
                                        $grade,
                                        $financialPeriod
                                    );

                                    $overheadRate = $this->resolveCentreOverheadRate(
                                        $centreOverheadsByCentre,
                                        $centreCode,
                                        $financialPeriod
                                    );

                                    $hourlyRate = $standardRate * (1 + $overheadRate);
                                }
                            } else {
                                $hourlyRate = (float) ($ratesByStaffId->get($staffId, 0));
                            }

                            return $forecastHours * $hourlyRate;
                        });
                    })
                    ->toArray();
            })
            ->toArray();
        return $data;
    }

    private function buildDataObject(
        array $CumulativeActuals,
        array $PeriodActuals,
        array $JobBudgetSpans,
        array $PlannedHours,
        array $StaffRates,
        array $CentreRates,
        array $CentreOverheads,
        array $JobGroupings,
        string $projectCode,
        string $startDate,
        string $endDate,
    ): array {

        // Create a lookup of non-cumulative financial periods by JobNumber for easy access when building the main job objects
        $nonCumulativeByJobNumber = collect($PeriodActuals)
            ->filter(fn($job) => isset($job['JobNumber']))
            ->keyBy(fn($job) => (string) $job['JobNumber']);

        $forecastCostByJobAndPeriod = $this->calculateForecastCostByJobAndPeriod(
            $PlannedHours,
            $StaffRates,
            $CentreRates,
            $CentreOverheads
        );

        // Fuse individual job financials with their respective budget spans and groupings
        $jobsFusedWithBudget = collect($CumulativeActuals)
            ->map(function ($job) use ($JobBudgetSpans, $nonCumulativeByJobNumber, $forecastCostByJobAndPeriod, $startDate, $endDate) {
                $jobNumber = isset($job['JobNumber']) ? (string) $job['JobNumber'] : null;
                $nonCumulativeMatch = $jobNumber ? $nonCumulativeByJobNumber->get($jobNumber) : null;

                $jobsFusedWithBudget = array_merge($job, [
                    'id' => $jobNumber ?? uniqid('job-', true),
                    'Shape' => 'Individual',
                    'GroupName' => null,
                    'BudgetJobNumber' => $jobNumber,
                    'JobBudgetSpans' => $jobNumber ? ($JobBudgetSpans[$jobNumber] ?? []) : [], // budget spans assigned here
                    'PeriodActuals' => $nonCumulativeMatch['PeriodActuals'] ?? null,
                    'ForecastCostByPeriod' => $jobNumber ? ($forecastCostByJobAndPeriod[$jobNumber] ?? []) : [],
                ]);

                $jobsFusedWithBudget['PeriodTotals'] = $this->buildPeriodTotals([$jobsFusedWithBudget], $startDate, $endDate);

                return $jobsFusedWithBudget;
            })
            ->values()
            ->toArray();

        // Create a lookup of jobs with budgets by their JobNumber for easy access when building groups
        $jobsWithBudgetsByNumber = collect($jobsFusedWithBudget)
            ->filter(fn($job) => isset($job['JobNumber']) && is_string($job['JobNumber']))
            ->keyBy(fn($job) => (string) $job['JobNumber']);


        // Create the period totals for the 'Total' group by aggregating all jobs with budgets
        $totalPeriodTotals = $this->buildPeriodTotals($jobsFusedWithBudget, $startDate, $endDate);

        $jobGroups = [
            [
                'id' => 'project-total',
                'Title' => 'Project total',
                'ProjectNumber' => $projectCode,
                'Shape' => 'Total',
                'JobNumber' => [],
                'BudgetJobNumber' => null,
                'GroupName' => 'Project total',
                'JobBudgetSpans' => [],
                'PeriodTotals' => $totalPeriodTotals,
            ],
            ...collect($JobGroupings)
                ->map(function ($group) use ($jobsWithBudgetsByNumber, $projectCode, $startDate, $endDate, $JobBudgetSpans) {
                    $groupId = (string) ($group['id'] ?? '');
                    $groupBudgetMode = in_array($group['budget_mode'] ?? 'aggregated', ['aggregated', 'custom'], true)
                        ? $group['budget_mode']
                        : 'aggregated';
                    $groupBudgetJobNumber = $this->makeGroupBudgetJobNumber($groupId);
                    $groupJobNumbers = collect($group['job_numbers'] ?? [])
                        ->filter(fn($jobNumber) => is_string($jobNumber) || is_numeric($jobNumber))
                        ->map(fn($jobNumber) => (string) $jobNumber)
                        ->values()
                        ->toArray();

                    $memberJobs = collect($groupJobNumbers)
                        ->map(fn($jobNumber) => $jobsWithBudgetsByNumber->get($jobNumber))
                        ->filter()
                        ->values()
                        ->toArray();

                    $groupOverrideSpans = collect($JobBudgetSpans)->get($groupBudgetJobNumber, []);
                    if (!is_array($groupOverrideSpans)) {
                        $groupOverrideSpans = [];
                    }

                    if (empty($groupOverrideSpans)) {
                        $groupOverrideSpans = collect($JobBudgetSpans)
                            ->flatten(1)
                            ->filter(fn($span) => (string) ($span['job_number'] ?? '') === $groupBudgetJobNumber)
                            ->values()
                            ->toArray();
                    }

                    $computedCombinedSpans = $this->combineBudgetSpansForGrouping(
                        jobs: $memberJobs,
                        budgetJobNumber: $groupBudgetJobNumber,
                        projectCode: $projectCode,
                        groupName: (string) ($group['group_name'] ?? ''),
                    );

                    $groupBudgetSpans = $groupBudgetMode === 'custom'
                        ? $groupOverrideSpans
                        : $computedCombinedSpans;

                    $memberJobsWithoutBudgets = collect($memberJobs)
                        ->map(function ($job) {
                            $job['JobBudgetSpans'] = [];
                            return $job;
                        })
                        ->values()
                        ->toArray();

                    $groupPeriodTotals = $this->buildPeriodTotals(
                        [
                            ...$memberJobsWithoutBudgets,
                            ['JobBudgetSpans' => $groupBudgetSpans],
                        ],
                        $startDate,
                        $endDate,
                    );

                    return [
                        'id' => $groupId,
                        'Title' => $group['group_name'] ?? '',
                        'ProjectNumber' => $projectCode,
                        'Shape' => 'Grouped',
                        'budget_mode' => $groupBudgetMode,
                        'JobNumber' => $groupJobNumbers,
                        'BudgetJobNumber' => $groupBudgetJobNumber,
                        'GroupName' => $group['group_name'] ?? null,
                        'HasCustomBudgetOverride' => $groupBudgetMode === 'custom',
                        'JobBudgetSpans' => $groupBudgetSpans,
                        'PeriodTotals' => $groupPeriodTotals,
                    ];
                })
                ->values()
                ->toArray(),
        ];

        $jobsWithBudgetsForResponse = collect($jobsFusedWithBudget)
            ->map(function ($job) {
                unset($job['CumulativeActuals'], $job['PeriodActuals'], $job['ForecastCostByPeriod']);
                return $job;
            })
            ->values()
            ->toArray();

        return [...$jobGroups, ...$jobsWithBudgetsForResponse];
    }

    private function buildPeriodTotals(array $jobs, string $startDate, string $endDate): array
    {
        $periodTotals = $this->initPeriodTotals($startDate, $endDate);
        // Collect forecast data for all jobs
        $forecastDatesWithData = [];
        foreach ($jobs as $job) {
            if (!empty($job['ForecastCostByPeriod'])) {
                foreach ($job['ForecastCostByPeriod'] as $periodKey => $forecastValue) {
                    $dateKey = is_numeric($periodKey)
                        ? $this->makeMonthKeyFromFinancialPeriod((int)$periodKey)
                        : $periodKey;
                    $forecastDatesWithData[$dateKey] = ($forecastDatesWithData[$dateKey] ?? 0) + (float)$forecastValue;
                }
            }
        }

        // Distribute budget only over the visible range
        $allBudgetSpans = [];
        foreach ($jobs as $job) {
            $allBudgetSpans = array_merge($allBudgetSpans, $job['JobBudgetSpans'] ?? []);
        }
        $budgetByMonth = $this->distributeBudgetOverPeriods($allBudgetSpans, $startDate, $endDate);
        foreach ($budgetByMonth as $monthKey => $amount) {
            if (isset($periodTotals[$monthKey])) {
                $periodTotals[$monthKey]['BudgetNonCumulative'] = $amount;
            }
        }

        // Aggregate non-cumulative values
        foreach ($jobs as $job) {
            foreach (($job['PeriodActuals'] ?? []) as $period) {
                $financialPeriod = $period['FinancialPeriod'] ?? null;
                if ($financialPeriod === null) {
                    continue;
                }
                $dateKey = $this->makeMonthKeyFromFinancialPeriod((int) $financialPeriod);
                if (!isset($periodTotals[$dateKey])) {
                    continue;
                }
                $periodTotals[$dateKey]['SpendNonCumulative'] =
                    ($periodTotals[$dateKey]['SpendNonCumulative'] ?? null) +
                    (float) ($period['ExpensesSpent'] ?? null) +
                    (float) ($period['StaffCost'] ?? null) +
                    (float) ($period['Overheads'] ?? null);
                $periodTotals[$dateKey]['InvoiceNonCumulative'] =
                    ($periodTotals[$dateKey]['InvoiceNonCumulative'] ?? null) +
                    (float) ($period['FeesBilled'] ?? null) +
                    (float) ($period['ExpensesBilled'] ?? null);

                $periodTotals[$dateKey]['CashFlowNonCumulative'] =
                    ($periodTotals[$dateKey]['CashFlowNonCumulative'] ?? null) +
                    (float) ($period['FeesBilled'] ?? null) -
                    (float) ($period['ExpensesSpent'] ?? null) -
                    (float) ($period['StaffCost'] ?? null) -
                    (float) ($period['Overheads'] ?? null);
            }
        }

        // Zero-index cumulative fields and accumulate from selected start date
        $sortedDateKeys = array_keys($periodTotals);
        usort($sortedDateKeys, fn($a, $b) => \Carbon\Carbon::createFromFormat('M Y', $a)->timestamp <=> \Carbon\Carbon::createFromFormat('M Y', $b)->timestamp);

        $runningSpend = 0.0;
        $runningInvoice = 0.0;
        $runningCashFlow = 0.0;
        $now = \Carbon\Carbon::now()->startOfMonth();
        foreach ($sortedDateKeys as $i => $dateKey) {
            $periodDate = \Carbon\Carbon::createFromFormat('M Y', $dateKey)->startOfMonth();
            $isFuture = $periodDate->gt($now);
            $spend = (float) ($periodTotals[$dateKey]['SpendNonCumulative'] ?? null);
            $invoice = (float) ($periodTotals[$dateKey]['InvoiceNonCumulative'] ?? null);
            $cashFlow = (float) ($periodTotals[$dateKey]['CashFlowNonCumulative'] ?? null);
            if ($isFuture) {
                $periodTotals[$dateKey]['SpendCumulative'] = null;
                $periodTotals[$dateKey]['InvoiceCumulative'] = null;
                $periodTotals[$dateKey]['CashFlowCumulative'] = null;
                $periodTotals[$dateKey]['SpendNonCumulative'] = null;
                $periodTotals[$dateKey]['InvoiceNonCumulative'] = null;
                $periodTotals[$dateKey]['CashFlowNonCumulative'] = null;
            } else if ($i === 0) {
                $periodTotals[$dateKey]['SpendCumulative'] = 0.0;
                $periodTotals[$dateKey]['InvoiceCumulative'] = 0.0;
                $periodTotals[$dateKey]['CashFlowCumulative'] = 0.0;
            } else {
                $runningSpend += $spend;
                $runningInvoice += $invoice;
                $runningCashFlow += $cashFlow;
                $periodTotals[$dateKey]['SpendCumulative'] = $runningSpend;
                $periodTotals[$dateKey]['InvoiceCumulative'] = $runningInvoice;
                $periodTotals[$dateKey]['CashFlowCumulative'] = $runningCashFlow;
            }
        }

        $sortedDateKeys = array_keys($periodTotals);
        usort($sortedDateKeys, fn($a, $b) => \Carbon\Carbon::createFromFormat('M Y', $a)->timestamp <=> \Carbon\Carbon::createFromFormat('M Y', $b)->timestamp);

        $runningBudgetTotal = 0.0;
        foreach ($sortedDateKeys as $dateKey) {
            $runningBudgetTotal += (float) ($periodTotals[$dateKey]['BudgetNonCumulative'] ?? 0);
            $periodTotals[$dateKey]['BudgetCumulative'] = $runningBudgetTotal;
        }

        // Calculate last actual spend date and value
        $lastActualSpendDate = null;
        $lastActualSpendValue = null;
        foreach ($sortedDateKeys as $dateKey) {
            $spend = $periodTotals[$dateKey]['SpendCumulative'];
            if ($spend !== null) {
                $lastActualSpendDate = $dateKey;
                $lastActualSpendValue = (float) $spend;
            }
        }

        // Calculate ForecastNonCumulative and ForecastCumulative for forecasted periods using forecastDatesWithData
        if ($lastActualSpendDate !== null && $lastActualSpendValue !== null) {
            $actualSpendBaseline = $lastActualSpendValue;
            $runningForecastDelta = 0.0;

            $startIndex = array_search($lastActualSpendDate, $sortedDateKeys);
            if ($startIndex !== false) {
                for ($i = $startIndex; $i < count($sortedDateKeys); $i++) {
                    $dateKey = $sortedDateKeys[$i];
                    $periodForecast = isset($forecastDatesWithData[$dateKey]) ? (float)$forecastDatesWithData[$dateKey] : 0;
                    $runningForecastDelta += $periodForecast;
                    $periodTotals[$dateKey]['ForecastNonCumulative'] = $periodForecast;
                    $periodTotals[$dateKey]['ForecastCumulative'] = $actualSpendBaseline + $runningForecastDelta;
                }
            }
        }

        return collect($sortedDateKeys)
            ->map(fn($dateKey) => $periodTotals[$dateKey])
            ->values()
            ->toArray();
    }
    /**
     * Distribute budget amounts only over the months that overlap with the selected date range.
     */
    private function distributeBudgetOverPeriods(array $budgetSpans, string $startDate, string $endDate): array
    {
        $budgetByMonth = [];
        foreach ($budgetSpans as $span) {
            $spanStart = \Carbon\Carbon::parse($span['start_date']);
            $spanEnd = \Carbon\Carbon::parse(min($span['end_date'], $endDate))->startOfMonth();
            $selectedStart = \Carbon\Carbon::parse($startDate)->startOfMonth();

            // Only start from the later of the budget start or selected start
            if ($spanStart->lt($selectedStart)) {
                $spanStart = $selectedStart->copy();
            }

            // Kept starting in the month before for some reason, skipping one month ahead
            $firstBudgetMonth = $spanStart->copy()->startOfMonth()->addMonth();


            // Only allocate if allocationStart is before or equal to spanEnd
            if ($firstBudgetMonth->gt($spanEnd)) {
                continue;
            }

            $months = $firstBudgetMonth->diffInMonths($spanEnd) + 1;
            if ($months <= 0) continue;

            $monthlyAmount = (float)$span['budget_amount'] / $months;
            $current = $firstBudgetMonth->copy();
            while ($current->lte($spanEnd)) {
                $key = $this->makeMonthKey($current);
                $budgetByMonth[$key] = ($budgetByMonth[$key] ?? 0) + $monthlyAmount;
                $current->addMonth();
            }
        }
        return $budgetByMonth;
    }

    private function initPeriodTotals(string $startDate, string $endDate): array
    {
        $totals = [];
        $current = \Carbon\Carbon::parse($startDate)->startOfMonth();
        $end = \Carbon\Carbon::parse($endDate)->startOfMonth();

        // // If a budgetStartDate is provided and is after the selected startDate, use it
        // if ($budgetStartDate && \Carbon\Carbon::parse($budgetStartDate)->gt($current)) {
        //     $current = \Carbon\Carbon::parse($budgetStartDate)->startOfMonth();
        // }

        while ($current->lte($end)) {
            $dateKey = $this->makeMonthKey($current);
            $totals[$dateKey] = [
                'Date' => $dateKey,
                'SpendCumulative' => null,
                'InvoiceCumulative' => null,
                'BudgetCumulative' => null,
                'PlannedCashFlowCumulative' => null,
                'CashFlowCumulative' => null,
                'CashFlowNonCumulative' => null,
                'ForecastNonCumulative' => null,
                'ForecastCumulative' => null,
                'SpendNonCumulative' => null,
                'InvoiceNonCumulative' => null,
                'BudgetNonCumulative' => null,
            ];

            $current->addMonth();
        }

        return $totals;
    }

    private function makeMonthKey(\Carbon\Carbon $date): string
    {
        return $date->format('M Y');
    }

    private function makeMonthKeyFromFinancialPeriod(int $financialPeriod): string
    {
        $financialPeriodPadded = str_pad((string) $financialPeriod, 6, '0', STR_PAD_LEFT);
        $financialYear = (int) substr($financialPeriodPadded, 0, 4);
        $financialMonth = (int) substr($financialPeriodPadded, 4, 2);

        $calendarMonth = $financialMonth <= 9 ? $financialMonth + 3 : $financialMonth - 9;
        $calendarYear = $financialMonth <= 9 ? $financialYear : $financialYear + 1;

        $date = \Carbon\Carbon::create($calendarYear, $calendarMonth, 1);

        return $this->makeMonthKey($date);
    }

    // Helper: convert date to financial period integer
    private function convertDateToFinancialPeriod(string $date): int
    {
        $dt = \Carbon\Carbon::parse($date);
        $year = (int) $dt->format('Y');
        $month = (int) $dt->format('n');
        $financialYear = $month >= 4 ? $year : $year - 1;
        $financialMonth = $month >= 4 ? $month - 3 : $month + 9;
        return (int) sprintf('%d%02d', $financialYear, $financialMonth);
    }

    private function makeGroupBudgetJobNumber(string $groupId): string
    {
        return self::GROUP_BUDGET_PREFIX . $groupId;
    }

    private function isGenericStaffId(mixed $staffId): bool
    {
        if ($staffId === null) {
            return false;
        }

        if (is_numeric($staffId)) {
            return (float) $staffId < 0;
        }

        return str_starts_with((string) $staffId, '-');
    }

    private function normalizeCentreCode(string $centreCode): string
    {
        $digits = preg_replace('/\D+/', '', $centreCode);
        if ($digits === null || $digits === '') {
            return '';
        }

        return str_pad(substr($digits, -3), 3, '0', STR_PAD_LEFT);
    }

    private function normalizeGrade(string $gradeLevel): string
    {
        $digits = preg_replace('/\D+/', '', $gradeLevel);
        if ($digits === null || $digits === '') {
            return '';
        }

        return 'G' . ltrim($digits, '0');
    }

    private function makeCentreStandardRateKey(string $groupCode, string $centreCode, string $grade, string $staffType): string
    {
        return strtoupper($groupCode) . '|' . $this->normalizeCentreCode($centreCode) . '|' . strtoupper($grade) . '|' . strtoupper($staffType);
    }

    private function resolveCentreStandardCostRate(
        \Illuminate\Support\Collection $centreRatesByKey,
        string $groupCode,
        string $centreCode,
        string $grade,
        ?int $financialPeriod
    ): float {
        // Business policy: generic forecast resources should prefer employee rates before agency rates.
        $preferredStaffTypes = ['EMPLOYEE', 'AGENCY'];

        foreach ($preferredStaffTypes as $staffType) {
            $key = $this->makeCentreStandardRateKey($groupCode, $centreCode, $grade, $staffType);
            $matches = $centreRatesByKey->get($key, []);
            if (empty($matches)) {
                continue;
            }

            $activeRate = collect($matches)
                ->filter(fn($rate) => $this->isCentreStandardRateEffectiveForFinancialPeriod($rate, $financialPeriod))
                ->sortByDesc(fn($rate) => (string) ($rate['ValidFrom'] ?? ''))
                ->first();

            if ($activeRate !== null) {
                return (float) ($activeRate['StandardCostRate'] ?? 0);
            }
        }

        return 0.0;
    }

    private function isCentreStandardRateEffectiveForFinancialPeriod(array $rate, ?int $financialPeriod): bool
    {
        if ($financialPeriod === null) {
            return true;
        }

        try {
            $from = isset($rate['ValidFrom']) && $rate['ValidFrom'] !== null
                ? $this->convertDateToFinancialPeriod((string) $rate['ValidFrom'])
                : null;
            $to = isset($rate['ValidTo']) && $rate['ValidTo'] !== null
                ? $this->convertDateToFinancialPeriod((string) $rate['ValidTo'])
                : null;
        } catch (\Throwable) {
            return false;
        }

        if ($from !== null && $from > $financialPeriod) {
            return false;
        }

        if ($to !== null && $to < $financialPeriod) {
            return false;
        }

        return true;
    }

    private function resolveCentreOverheadRate(
        \Illuminate\Support\Collection $centreOverheadsByCentre,
        string $centreCode,
        ?int $financialPeriod
    ): float {
        $rates = collect($centreOverheadsByCentre->get($this->normalizeCentreCode($centreCode), []));
        if ($rates->isEmpty()) {
            return 0.0;
        }

        $rates = $rates->filter(function ($rate) use ($financialPeriod) {
            if ($financialPeriod === null) {
                return true;
            }

            $from = isset($rate['FinancialPeriod']) ? (int) $rate['FinancialPeriod'] : null;
            $to = isset($rate['FinancialPeriodTo']) && $rate['FinancialPeriodTo'] !== null
                ? (int) $rate['FinancialPeriodTo']
                : null;

            if ($from !== null && $from > $financialPeriod) {
                return false;
            }

            if ($to !== null && $to < $financialPeriod) {
                return false;
            }

            return true;
        });

        if ($rates->isEmpty()) {
            return 0.0;
        }

        // Prefer productive home rates for forecast delivery work, then deterministic fallbacks.
        $candidate = $rates
            ->sortByDesc(fn($rate) => (int) ($rate['FinancialPeriod'] ?? 0))
            ->first(
                fn($rate) => ((int) ($rate['Productive'] ?? 0)) === 1 &&
                    strtolower((string) ($rate['Location'] ?? '')) === 'home'
            );

        if ($candidate === null) {
            $candidate = $rates
                ->sortByDesc(fn($rate) => (int) ($rate['FinancialPeriod'] ?? 0))
                ->first(fn($rate) => ((int) ($rate['Productive'] ?? 0)) === 1);
        }

        if ($candidate === null) {
            $candidate = $rates->sortByDesc(fn($rate) => (int) ($rate['FinancialPeriod'] ?? 0))->first();
        }

        return (float) ($candidate['OverheadRecoveryRate'] ?? 0);
    }

    private function combineBudgetSpansForGrouping(
        array $jobs,
        string $budgetJobNumber,
        string $projectCode,
        string $groupName,
    ): array {
        return collect($jobs)
            ->flatMap(fn($job) => $job['JobBudgetSpans'] ?? [])
            ->filter(fn($span) => !empty($span['start_date']) && !empty($span['end_date']))
            ->groupBy(fn($span) => ($span['start_date'] ?? '') . '|' . ($span['end_date'] ?? '') . '|' . ($span['currency'] ?? 'GBP'))
            ->map(function ($spans, $groupKey) use ($budgetJobNumber, $projectCode, $groupName) {
                [$startDate, $endDate, $currency] = explode('|', (string) $groupKey);

                $totalBudgetAmount = collect($spans)->sum(fn($span) => (float) ($span['budget_amount'] ?? 0));

                return [
                    'id' => 'computed-' . md5($groupKey),
                    'job_number' => $budgetJobNumber,
                    'project_number' => $projectCode,
                    'name' => trim($groupName) !== ''
                        ? $groupName . ' | ' . $startDate . '-' . $endDate
                        : $startDate . '-' . $endDate,
                    'start_date' => $startDate,
                    'end_date' => $endDate,
                    'budget_amount' => $totalBudgetAmount,
                    'currency' => $currency ?: 'GBP',
                ];
            })
            ->sortBy('start_date')
            ->values()
            ->toArray();
    }
}
