import { fireEvent, render, screen } from '@testing-library/react';
import { UniqueJob } from '../types/project';
import BudgetSpendGraphs from './BudgetSpendGraphs';

const lineGraphMock = vi.hoisted(() => vi.fn());
const budgetTooltipMock = vi.hoisted(() => vi.fn());
const jobGroupDialogMock = vi.hoisted(() => vi.fn());

vi.mock('@/Components/ui/card', () => ({
    Card: ({ children }: any) => <div>{children}</div>,
    CardHeader: ({ children }: any) => <div>{children}</div>,
    CardContent: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/Components/ui/tooltip', () => ({
    TooltipProvider: ({ children }: any) => <>{children}</>,
    Tooltip: ({ children }: any) => <>{children}</>,
    TooltipTrigger: ({ children }: any) => <>{children}</>,
    TooltipContent: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/Components/ui/label', () => ({
    Label: ({ children, htmlFor, className }: any) => (
        <label htmlFor={htmlFor} className={className}>
            {children}
        </label>
    ),
}));

vi.mock('@/Components/ui/switch', () => ({
    Switch: ({ id, checked, onCheckedChange }: any) => (
        <input
            id={id}
            role="switch"
            type="checkbox"
            checked={checked}
            onChange={() => onCheckedChange(!checked)}
        />
    ),
}));

vi.mock('@/Components/ui/dropdown-menu', () => ({
    DropdownMenu: ({ children }: any) => <div>{children}</div>,
    DropdownMenuTrigger: ({ children }: any) => <>{children}</>,
    DropdownMenuContent: ({ children }: any) => <div>{children}</div>,
    DropdownMenuLabel: ({ children }: any) => <div>{children}</div>,
    DropdownMenuSeparator: () => <hr />,
    DropdownMenuItem: ({ children, onClick, disabled, className }: any) => (
        <button type="button" onClick={onClick} disabled={disabled} className={className}>
            {children}
        </button>
    ),
}));

vi.mock('./BudgetTooltip', () => ({
    BudgetTooltip: (props: any) => {
        budgetTooltipMock(props);
        return (
            <div data-testid="budget-tooltip">
                {props.shape}|{String(props.isGroupedAggregatedBudget)}|{props.groupedJobSuffixes ?? 'none'}|{props.groupedIndividualJobs.length}
            </div>
        );
    },
}));

vi.mock('./JobNavigationBar', () => ({
    default: ({ jobs, setSelectedJob, setIsGroupingDialogOpen }: any) => (
        <div>
            <button type="button" onClick={() => setSelectedJob(jobs[0])}>
                Select first job
            </button>
            <button type="button" onClick={() => setIsGroupingDialogOpen(true)}>
                Open grouping dialog
            </button>
        </div>
    ),
}));

vi.mock('./LineGraph', () => ({
    default: (props: any) => {
        lineGraphMock(props);
        return <div data-testid="line-graph">{props.title}</div>;
    },
}));

vi.mock('./JobGroupDialog', () => ({
    default: (props: any) => {
        jobGroupDialogMock(props);
        return (
            <div data-testid="job-group-dialog" data-open={String(props.isGroupingDialogOpen)}>
                JobGroupDialog
            </div>
        );
    },
}));

vi.mock('./DeleteConfirmDialog', () => ({
    DeleteConfirmDialog: ({ open, onConfirm, onOpenChange, type }: any) =>
        open ? (
            <div data-testid={`delete-confirm-${type}`}>
                <button type="button" onClick={onConfirm}>
                    Confirm {type}
                </button>
                <button type="button" onClick={() => onOpenChange(false)}>
                    Close {type}
                </button>
            </div>
        ) : null,
}));

describe('BudgetSpendGraphs', () => {
    const alertSpy = vi.fn();

    const totalJob: UniqueJob = {
        id: 't-1',
        Title: 'Project total',
        ProjectNumber: '123456',
        Shape: 'Total',
        JobNumber: '123456',
        GroupName: 'Project total',
        JobBudgetSpans: [],
        PeriodTotals: [],
    };

    const groupedJob: UniqueJob = {
        id: '8',
        Title: 'SMEP',
        ProjectNumber: '123456',
        Shape: 'Grouped',
        budget_mode: 'aggregated',
        JobNumber: ['123456-01', '123456-02'],
        GroupName: 'SMEP Group',
        HasCustomBudgetOverride: true,
        JobBudgetSpans: [],
        PeriodTotals: [],
    };

    const individualA: UniqueJob = {
        id: 'j-1',
        Title: 'Architecture',
        ProjectNumber: '123456',
        Shape: 'Individual',
        JobNumber: '123456-01',
        GroupName: null,
        JobBudgetSpans: [],
        PeriodTotals: [],
    };

    const individualB: UniqueJob = {
        id: 'j-2',
        Title: 'Structure',
        ProjectNumber: '123456',
        Shape: 'Individual',
        JobNumber: '123456-02',
        GroupName: null,
        JobBudgetSpans: [],
        PeriodTotals: [],
    };

    const jobs: UniqueJob[] = [totalJob, groupedJob, individualA, individualB];

    const renderComponent = (
        selectedJob: UniqueJob,
        overrides: Partial<React.ComponentProps<typeof BudgetSpendGraphs>> = {},
    ) => {
        const props: React.ComponentProps<typeof BudgetSpendGraphs> = {
            jobs,
            selectedJob,
            setSelectedJob: vi.fn(),
            setIsGroupingDialogOpen: vi.fn(),
            dateRanges: ['2025-04-01', '2025-06-30'],
            forecastCostByJob: {},
            onToggleBudgetTable: vi.fn(),
            onEditGrouping: vi.fn(),
            onDeleteGrouping: vi.fn(),
            onResetGroupingBudgets: vi.fn(),
            onToggleExportDialog: vi.fn(),
            ...overrides,
        };

        const view = render(<BudgetSpendGraphs {...props} />);
        return { ...view, props };
    };

    beforeEach(() => {
        vi.clearAllMocks();
        Object.defineProperty(window, 'alert', {
            writable: true,
            value: alertSpy,
        });
        lineGraphMock.mockClear();
        budgetTooltipMock.mockClear();
        jobGroupDialogMock.mockClear();
    });

    it('renders total mode, disables add-budget button, and handles total actions', () => {
        const { container, props } = renderComponent(totalJob);

        expect(screen.getByTestId('line-graph')).toHaveTextContent('Project total');
        expect(lineGraphMock).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'Total', isCumulative: true }),
        );

        const iconButtons = container.querySelectorAll(
            'button.rounded.border.bg-gray-100.p-1.transition-colors',
        );
        expect(iconButtons[0]).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: /Export to Excel/i }));
        expect(props.onToggleExportDialog).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: /View Details/i }));
        expect(alertSpy).toHaveBeenCalledWith('Viewing details for: Project total');
    });

    it('renders individual mode and triggers budget table, export, and archive actions', () => {
        const { container, props } = renderComponent(individualA);

        expect(lineGraphMock).toHaveBeenCalledWith(
            expect.objectContaining({
                type: 'Individual',
                title: 'Architecture (01)',
                isCumulative: true,
            }),
        );

        const iconButtons = container.querySelectorAll(
            'button.rounded.border.bg-gray-100.p-1.transition-colors',
        );
        fireEvent.click(iconButtons[0]);
        expect(props.onToggleBudgetTable).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: /Export to Excel/i }));
        expect(props.onToggleExportDialog).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: /Archive Job/i }));
        expect(alertSpy).toHaveBeenCalledWith('Archiving Job: Architecture');
    });

    it('passes grouped tooltip context and toggles cumulative switch/label', () => {
        renderComponent(groupedJob);

        expect(screen.getByTestId('budget-tooltip')).toHaveTextContent(
            'Grouped|true|01, 02|3',
        );

        expect(screen.getByText('Cumulative')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('switch'));

        expect(screen.getByText('Non-Cumulative')).toBeInTheDocument();
        expect(lineGraphMock).toHaveBeenLastCalledWith(
            expect.objectContaining({ type: 'Grouped', isCumulative: false }),
        );
    });

    it('opens grouped edit dialog and grouped delete confirmation flow', () => {
        const { props } = renderComponent(groupedJob);

        expect(screen.getByTestId('job-group-dialog')).toHaveAttribute('data-open', 'false');

        fireEvent.click(screen.getByRole('button', { name: /Edit Grouping/i }));
        expect(screen.getByTestId('job-group-dialog')).toHaveAttribute('data-open', 'true');

        fireEvent.click(screen.getByRole('button', { name: /Delete Grouping/i }));
        expect(screen.getByTestId('delete-confirm-grouping')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Confirm grouping/i }));
        expect(props.onDeleteGrouping).toHaveBeenCalledWith(8);
    });

    it('opens custom budget delete confirmation and calls reset callback', () => {
        const { props } = renderComponent(groupedJob);

        fireEvent.click(screen.getByRole('button', { name: /Delete Custom Budget/i }));
        expect(screen.getByTestId('delete-confirm-budget')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Confirm budget/i }));
        expect(props.onResetGroupingBudgets).toHaveBeenCalledWith(8);
    });
});