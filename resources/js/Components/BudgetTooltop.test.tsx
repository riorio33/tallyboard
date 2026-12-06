import { render, screen } from '@testing-library/react';
import { BudgetTooltip } from './BudgetTooltip';

vi.mock('@/Components/ui/tooltip', () => ({
    TooltipProvider: ({ children }: { children: React.ReactNode }) => (
        <>{children}</>
    ),
    Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    TooltipTrigger: ({ children }: { children: React.ReactNode }) => (
        <>{children}</>
    ),
    TooltipContent: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="budget-tooltip-content">{children}</div>
    ),
}));

describe('BudgetTooltip', () => {
    const groupedJobNumbers = ['123456-01', '123456-02'];
    const groupedIndividualJobs = [
        { JobNumber: '123456-01', Title: 'Alpha Job' },
    ];

    function renderBudgetTooltip(
        overrides: Partial<React.ComponentProps<typeof BudgetTooltip>> = {},
    ) {
        return render(
            <BudgetTooltip
                shape="Individual"
                isGroupedAggregatedBudget={false}
                groupedJobSuffixes="01 | 02"
                groupedJobNumbers={groupedJobNumbers}
                groupedIndividualJobs={groupedIndividualJobs}
                {...overrides}
            />,
        );
    }

    it('renders Total label and total tooltip content', () => {
        renderBudgetTooltip({ shape: 'Total' });

        expect(screen.getByText('Total')).toBeInTheDocument();
        expect(
            screen.getByText(
                'This graph is showing the total budget and spend across the selected project scope.',
            ),
        ).toBeInTheDocument();
    });

    it('renders Individual label and individual tooltip content', () => {
        renderBudgetTooltip({ shape: 'Individual' });

        expect(screen.getByText('Individual')).toBeInTheDocument();
        expect(
            screen.getByText(
                'This graph is showing budget and spend for an individual job.',
            ),
        ).toBeInTheDocument();
    });

    it('renders grouped aggregated label with suffixes and job tracking list', () => {
        renderBudgetTooltip({
            shape: 'Grouped',
            isGroupedAggregatedBudget: true,
            groupedJobSuffixes: '01 | 02',
        });

        expect(
            screen.getByText('Tracking budgets from (01 | 02)'),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/This grouping is tracking the .* budgets set in:/),
        ).toBeInTheDocument();
        expect(screen.getByText('123456-01 | Alpha Job')).toBeInTheDocument();
        expect(screen.getByText('123456-02 | Unknown')).toBeInTheDocument();
    });

    it('renders grouped custom budget label when suffixes are missing', () => {
        renderBudgetTooltip({
            shape: 'Grouped',
            isGroupedAggregatedBudget: true,
            groupedJobSuffixes: undefined,
        });

        expect(screen.getByText('Custom Budget')).toBeInTheDocument();
    });

    it('renders grouped custom budget explanatory copy when not aggregated', () => {
        renderBudgetTooltip({
            shape: 'Grouped',
            isGroupedAggregatedBudget: false,
        });

        expect(screen.getByText('Custom Budget')).toBeInTheDocument();
        expect(
            screen.getByText(
                /This grouping has a custom budget set, which means any budgets set in the individual jobs will be ignored\./,
            ),
        ).toBeInTheDocument();
    });
});