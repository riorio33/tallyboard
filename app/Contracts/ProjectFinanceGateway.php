<?php

namespace App\Contracts;

/**
 * Read-only access to the finance system of record.
 *
 * Financial periods are integers in YYYYPP form, where PP is the month of the
 * financial year (01 = April, 12 = March).
 */
interface ProjectFinanceGateway
{
    /**
     * @return list<array{ProjectNumber: string, Title: string}>
     */
    public function searchProjects(string $term, int $limit = 10): array;

    /**
     * Jobs of a project, each with its running totals per period under "CumulativeActuals".
     *
     * @return list<array<string, mixed>>
     */
    public function jobsWithCumulativeFinancials(string $projectNumber, int $fromPeriod, int $toPeriod): array;

    /**
     * Jobs of a project, each with its in-period actuals under "PeriodActuals".
     *
     * @return list<array<string, mixed>>
     */
    public function jobsWithPeriodFinancials(string $projectNumber, int $fromPeriod, int $toPeriod): array;

    /**
     * Planned hours per job, staff member and week.
     *
     * @return list<array<string, mixed>>
     */
    public function forecastTimesheets(string $projectNumber, int $fromPeriod, int $toPeriod): array;

    /**
     * Current cost and overhead rates for named staff.
     *
     * @param  list<int|string>  $staffIds
     * @return list<array<string, mixed>>
     */
    public function staffRates(array $staffIds): array;

    /**
     * Standard cost rates by group, cost centre and grade, used for unassigned resources.
     *
     * @param  list<string>  $groupCodes
     * @param  list<string>  $centreCodes
     * @param  list<string>  $grades
     * @return list<array<string, mixed>>
     */
    public function centreRates(array $groupCodes, array $centreCodes, array $grades): array;

    /**
     * Current overhead recovery rates by cost centre.
     *
     * @param  list<string>  $centreCodes
     * @return list<array<string, mixed>>
     */
    public function centreOverheads(array $centreCodes): array;
}
