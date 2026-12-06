export type PieChartData = {
    name: string;
    value: number;
};

export type PeriodTotal = {
    Date: any | null;
    SpendCumulative: number | null;
    InvoiceCumulative: number | null;
    BudgetCumulative: number | null;
    PlannedCashFlowCumulative: number | null;
    CashFlowCumulative: number | null;
    ResourceForecast: number | null;
    SpendNonCumulative: number | null;
    InvoiceNonCumulative: number | null;
    BudgetNonCumulative: number | null;
};

export interface MenuItem {
    label: string;
    action: () => void;
    destructive?: boolean;
}

export type GraphType = 'Total' | 'Grouped' | 'Individual';
