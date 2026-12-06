import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { UniqueJob } from '../types/project';
import ExportDialog from './ExportDialog';

const excelSpy = vi.hoisted(() => {
    const workbooks: Array<{
        addWorksheet: ReturnType<typeof vi.fn>;
        xlsx: { writeBuffer: ReturnType<typeof vi.fn> };
        sheets: Array<{ name: string }>;
    }> = [];

    const Workbook = vi.fn(() => {
        const sheets: Array<{ name: string }> = [];

        const workbook = {
            sheets,
            addWorksheet: vi.fn((name: string) => {
                sheets.push({ name });
                return {
                    addRow: vi.fn(),
                    mergeCells: vi.fn(),
                    getCell: vi.fn(() => ({
                        font: {},
                        border: {},
                        value: undefined,
                        numFmt: undefined,
                    })),
                    columns: [],
                };
            }),
            xlsx: {
                writeBuffer: vi.fn(async () => new ArrayBuffer(8)),
            },
        };

        workbooks.push(workbook);
        return workbook;
    });

    return {
        Workbook,
        getLastWorkbook: () => workbooks[workbooks.length - 1],
        reset: () => {
            Workbook.mockClear();
            workbooks.length = 0;
        },
    };
});

vi.mock('exceljs', () => ({
    default: {
        Workbook: excelSpy.Workbook,
    },
}));

vi.mock('sonner', () => ({
    toast: {
        error: vi.fn(),
        success: vi.fn(),
    },
}));

describe('ExportDialog', () => {
    const onOpenChange = vi.fn();

    const jobs: UniqueJob[] = [
        {
            id: 'total-1',
            Shape: 'Total',
            Title: 'Total Overview',
            ProjectNumber: '123456',
            JobNumber: '123456',
            GroupName: null,
            JobBudgetSpans: [],
        },
        {
            id: 'group-1',
            Shape: 'Grouped',
            Title: 'Structures Group',
            GroupName: 'Structures Group',
            ProjectNumber: '123456',
            JobNumber: ['123456-01', '123456-02'],
            JobBudgetSpans: [],
            PeriodTotals: [
                {
                    Date: 'Apr 2025',
                    BudgetNonCumulative: 100,
                    BudgetCumulative: 100,
                    SpendNonCumulative: 50,
                    SpendCumulative: 50,
                    InvoiceCumulative: 0,
                    PlannedCashFlowCumulative: 0,
                    CashFlowCumulative: 0,
                    ResourceForecast: 0,
                    InvoiceNonCumulative: 0,
                },
            ],
        },
        {
            id: 'job-1',
            Shape: 'Individual',
            Title: 'Alpha',
            ProjectNumber: '123456',
            JobNumber: '123456-01',
            GroupName: null,
            JobBudgetSpans: [],
            PeriodTotals: [
                {
                    Date: 'Apr 2025',
                    BudgetNonCumulative: 1000,
                    BudgetCumulative: 1000,
                    SpendNonCumulative: 700,
                    SpendCumulative: 700,
                    InvoiceCumulative: 0,
                    PlannedCashFlowCumulative: 0,
                    CashFlowCumulative: 0,
                    ResourceForecast: 0,
                    InvoiceNonCumulative: 0,
                },
                {
                    Date: 'May 2025',
                    BudgetNonCumulative: 1100,
                    BudgetCumulative: 2100,
                    SpendNonCumulative: 800,
                    SpendCumulative: 1500,
                    InvoiceCumulative: 0,
                    PlannedCashFlowCumulative: 0,
                    CashFlowCumulative: 0,
                    ResourceForecast: 0,
                    InvoiceNonCumulative: 0,
                },
            ],
        },
    ];

    const baseProps = {
        jobs,
        projectCode: '123456',
        dateRange: ['2025-04-01', '2025-06-30'] as [string, string],
        open: true,
        onOpenChange,
    };

    const renderDialog = (overrides: Partial<React.ComponentProps<typeof ExportDialog>> = {}) =>
        render(<ExportDialog {...baseProps} {...overrides} />);

    beforeEach(() => {
        vi.clearAllMocks();
        excelSpy.reset();
        Object.defineProperty(URL, 'createObjectURL', {
            writable: true,
            value: vi.fn(() => 'blob:mock-export'),
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
            writable: true,
            value: vi.fn(() => undefined),
        });
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
            () => undefined,
        );
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('renders grouped/individual/total sections with formatted job labels', async () => {
        renderDialog();

        expect(screen.getByText('Export jobs')).toBeInTheDocument();
        expect(screen.getByText('Total')).toBeInTheDocument();
        expect(screen.getByText('Grouped')).toBeInTheDocument();
        expect(screen.getByText('Individual')).toBeInTheDocument();

        expect(screen.getByText('Project total')).toBeInTheDocument();
        expect(
            screen.getByText('(01, 02) | Structures Group'),
        ).toBeInTheDocument();
        expect(screen.getByText('123456-01 | Alpha')).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.getByDisplayValue('123456_2025-04-01_2025-06-30_budget_export')).toBeInTheDocument();
        });
    });

    it('strips .xlsx from filename input and toggles all selections', async () => {
        const user = userEvent.setup();
        renderDialog();

        const fileNameInput = await screen.findByDisplayValue(
            '123456_2025-04-01_2025-06-30_budget_export',
        );
        fireEvent.change(fileNameInput, { target: { value: 'my-export.xlsx' } });
        expect(screen.getByDisplayValue('my-export')).toBeInTheDocument();

        const exportButton = screen.getByRole('button', {
            name: /Export Selected/i,
        });
        expect(exportButton).toBeDisabled();

        const selectAllButton = screen.getByRole('button', {
            name: /Select all/i,
        });

        await user.click(selectAllButton);

        expect(
            screen.getByRole('button', { name: /Deselect all/i }),
        ).toBeInTheDocument();
        expect(exportButton).toBeEnabled();

        await user.click(screen.getByRole('button', { name: /Deselect all/i }));
        expect(exportButton).toBeDisabled();
    });

    it('cancels and resets selection state while closing dialog', async () => {
        const user = userEvent.setup();
        renderDialog();

        await user.click(screen.getByRole('button', { name: /Select all/i }));
        expect(
            screen.getByRole('button', { name: /Deselect all/i }),
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Cancel/i }));

        expect(onOpenChange).toHaveBeenCalledWith(false);
        expect(screen.getByRole('button', { name: /Select all/i })).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /Export Selected/i }),
        ).toBeDisabled();
    });

    it('shows an error when date range is invalid', async () => {
        const user = userEvent.setup();
        renderDialog({ dateRange: ['invalid', '2025-06-30'] });

        const individualRow = screen
            .getByText('123456-01 | Alpha')
            .closest('div');
        expect(individualRow).not.toBeNull();

        await user.click(within(individualRow as HTMLElement).getByRole('checkbox'));
        await user.click(screen.getByRole('button', { name: /Export Selected/i }));

        expect(toast.error).toHaveBeenCalledWith('Invalid date range for export.');
        expect(excelSpy.Workbook).not.toHaveBeenCalled();
    });

    it('shows an error when selected jobs have no period data in range', async () => {
        const user = userEvent.setup();
        const jobsWithoutRangeData: UniqueJob[] = [
            {
                ...jobs[2],
                PeriodTotals: [
                    {
                        Date: 'Jan 2024',
                        BudgetNonCumulative: 1000,
                        BudgetCumulative: 1000,
                        SpendNonCumulative: 700,
                        SpendCumulative: 700,
                        InvoiceCumulative: 0,
                        PlannedCashFlowCumulative: 0,
                        CashFlowCumulative: 0,
                        ResourceForecast: 0,
                        InvoiceNonCumulative: 0,
                    },
                ],
            },
        ];

        renderDialog({ jobs: jobsWithoutRangeData });

        await user.click(screen.getByRole('checkbox'));
        await user.click(screen.getByRole('button', { name: /Export Selected/i }));

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalledWith(
                'No period data found in the selected range.',
            );
        });
    });

    it('exports workbook, downloads file, and closes dialog on success', async () => {
        const user = userEvent.setup();
        renderDialog();

        await user.click(screen.getByRole('button', { name: /Select all/i }));
        await user.click(screen.getByRole('button', { name: /Export Selected/i }));

        await waitFor(() => {
            expect(excelSpy.Workbook).toHaveBeenCalledTimes(1);
        });

        const workbook = excelSpy.getLastWorkbook();
        expect(workbook.addWorksheet).toHaveBeenCalled();
        expect(workbook.sheets.map((sheet) => sheet.name)).toContain(
            'Jobs',
        );
        expect(workbook.xlsx.writeBuffer).toHaveBeenCalledTimes(1);

        expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
        expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-export');

        expect(onOpenChange).toHaveBeenCalledWith(false);
        expect(toast.success).toHaveBeenCalledWith('XLSX exported.');
    });
});