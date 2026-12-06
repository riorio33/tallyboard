import { render, screen } from '@testing-library/react';
import { UniqueJob } from '../types/project';
import LineGraph from './LineGraph';

const rechartsSpy = vi.hoisted(() => ({
    lineProps: [] as Array<{ name?: string; dataKey?: string }>,
    yAxisProps: [] as Array<{ tickFormatter?: (value: number) => string }>,
    tooltipProps: [] as Array<{ formatter?: (value: number) => string }>,
    lineChartProps: [] as Array<{ data?: unknown[] }>,
    referenceLineProps: [] as Array<{ x?: string }>,
    reset() {
        this.lineProps = [];
        this.yAxisProps = [];
        this.tooltipProps = [];
        this.lineChartProps = [];
        this.referenceLineProps = [];
    },
}));

vi.mock('recharts', () => ({
    ResponsiveContainer: ({ children }: any) => (
        <div data-testid="responsive-container">{children}</div>
    ),
    LineChart: ({ children, ...props }: any) => {
        rechartsSpy.lineChartProps.push(props);
        return <div data-testid="line-chart">{children}</div>;
    },
    CartesianGrid: () => <div data-testid="cartesian-grid" />,
    XAxis: () => <div data-testid="x-axis" />,
    YAxis: (props: any) => {
        rechartsSpy.yAxisProps.push(props);
        return <div data-testid="y-axis" />;
    },
    Tooltip: (props: any) => {
        rechartsSpy.tooltipProps.push(props);
        return <div data-testid="tooltip" />;
    },
    Legend: () => <div data-testid="legend" />,
    Line: (props: any) => {
        rechartsSpy.lineProps.push(props);
        return <div data-testid={`line-${props.name}`} />;
    },
    ReferenceLine: (props: any) => {
        rechartsSpy.referenceLineProps.push(props);
        return <div data-testid="reference-line" />;
    },
}));

describe('LineGraph', () => {
    const periodData = [
        {
            Date: 'Jan 2025',
            SpendCumulative: 1000,
            SpendNonCumulative: 100,
            BudgetCumulative: 1200,
            BudgetNonCumulative: 120,
            InvoiceCumulative: 800,
            InvoiceNonCumulative: 80,
            CashFlowCumulative: 700,
            PlannedCashFlowCumulative: 900,
            ResourceForecast: 950,
        },
    ];

    const renderLineGraph = (overrides: Partial<React.ComponentProps<typeof LineGraph>> = {}) =>
        render(
            <LineGraph
                periodData={periodData}
                title="My Graph"
                jobNumber="123456-01"
                type="Individual"
                isCumulative={true}
                {...overrides}
            />,
        );

    beforeEach(() => {
        rechartsSpy.reset();
        vi.clearAllMocks();
    });

    it('passes period data into LineChart', () => {
        renderLineGraph();
        expect(rechartsSpy.lineChartProps[0].data).toEqual(periodData);
    });

    it('uses cumulative data keys when isCumulative is true', () => {
        renderLineGraph({ isCumulative: true });

        const dataKeysByName = Object.fromEntries(
            rechartsSpy.lineProps.map((line) => [line.name, line.dataKey]),
        );

        expect(dataKeysByName.Spend).toBe('SpendCumulative');
        expect(dataKeysByName.Budget).toBe('BudgetCumulative');
    });

    it('uses non-cumulative data keys when isCumulative is false', () => {
        renderLineGraph({ isCumulative: false });

        const dataKeysByName = Object.fromEntries(
            rechartsSpy.lineProps.map((line) => [line.name, line.dataKey]),
        );

        expect(dataKeysByName.Spend).toBe('SpendNonCumulative');
        expect(dataKeysByName.Budget).toBe('BudgetNonCumulative');
    });

    it('renders total-only lines when title is Project total', () => {
        renderLineGraph({ title: 'Project total', isCumulative: true });

        const names = rechartsSpy.lineProps.map((line) => line.name);
        expect(names).toEqual(
            expect.arrayContaining([
                'Spend',
                'Budget',
                'Forecast',
                'Invoicing',
                'Cash Flow',
            ]),
        );
    });

    it('does not render total-only lines when title is not Project total', () => {
        renderLineGraph({ title: 'Grouped Job Graph' });

        const names = rechartsSpy.lineProps.map((line) => line.name);
        expect(names).not.toContain('Invoicing');
        expect(names).not.toContain('Actual Cash Flow');
        expect(names).not.toContain('Planned Cash Flow');
    });

    it('passes formatter functions to YAxis and Tooltip', () => {
        renderLineGraph();

        const yAxisFormatter = rechartsSpy.yAxisProps[0].tickFormatter;
        const tooltipFormatter = rechartsSpy.tooltipProps[0].formatter;

        expect(yAxisFormatter?.(1250000)).toBe('£1.3M');
        expect(yAxisFormatter?.(1500)).toBe('£1.5k');
        expect(yAxisFormatter?.(12.5)).toBe('£12.50');
        expect(tooltipFormatter?.(1234.5)).toBe('£1,234.50');
    });

    it('renders a reference line for the current month-year', () => {
        renderLineGraph();

        const expected = new Date().toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
        });

        expect(rechartsSpy.referenceLineProps[0].x).toBe(expected);
    });

    it('does not render JobGroupDialog', () => {
        renderLineGraph({ type: 'Grouped' });
        expect(screen.queryByTestId('job-group-dialog')).not.toBeInTheDocument();
    });
});
