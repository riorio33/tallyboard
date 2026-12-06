import type { PeriodTotal } from './charts';

export type FinancialPeriodData = {
    FinancialPeriod: number | null;
    Date: any | null;
    StaffCost: number | null;
    Overheads: number | null;
    ExpensesSpent: number | null;
    CashFlow: number | null;
    FeesBilled: number | null;
    ExpensesBilled: number | null;
    Total: number | null;
    Hours: number | null;
    BudgetTotal: number | null;
    Invoice: number | null;
    ResourceForecast: number | null;
};

export type JobBudgetSpan = {
    job_number: string | string[];
    project_number: string;
    id: string;
    start_date: string | null;
    end_date: string | null;
    budget_amount: number | null;
    name: string;
    currency: string;
};

export type UniqueJob = {
    id: string;
    Title: string;
    ProjectNumber: string;
    Shape: 'Total' | 'Grouped' | 'Individual';
    budget_mode?: 'aggregated' | 'custom';
    JobNumber: string | Array<string>;
    BudgetJobNumber?: string | null;
    GroupName: string | null;
    HasCustomBudgetOverride?: boolean;
    JobBudgetSpans: JobBudgetSpan[] | null;
    PeriodTotals?: PeriodTotal[] | null;
};

export type LaravelJobGrouping = {
    id: string;
    group_name: string;
    budget_mode: 'aggregated' | 'custom';
    job_numbers: Array<string>;
};

export type ProjectSummary = {
    ProjectNumber: string;
    Title: string;
};
