// BudgetTableDialog.test.tsx
import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { JobBudgetSpan, UniqueJob } from '../types/project';
import BudgetTableDialog from './BudgetTableDialog';

configure({
    getElementError: (message) => new Error(message as any), // removes DOM dump
});

// --- Fixtures ---
const baseJob: UniqueJob = {
    id: '',
    Shape: 'Individual',
    GroupName: '',
    Title: 'Alpha',
    JobNumber: '123123-01',
    ProjectNumber: '123123',
    JobBudgetSpans: [],
};

const groupedJob: UniqueJob = {
    id: '9',
    Shape: 'Grouped',
    GroupName: 'Grouped Alpha',
    Title: 'Grouped Alpha',
    JobNumber: ['123123-01', '123123-02'],
    BudgetJobNumber: '__group__9',
    ProjectNumber: '123123',
    JobBudgetSpans: [],
};

const baseBudgetSpan: JobBudgetSpan = {
    id: 'b1',
    job_number: '123123-01',
    project_number: '123123',
    name: 'Alpha | 2025-02-01-2025-11-30',
    start_date: '2025-01-01',
    end_date: '2025-12-31',
    budget_amount: 125000,
    currency: 'GBP',
};

const groupedJobWithChildBudgets: UniqueJob = {
    ...groupedJob,
    budget_mode: 'aggregated',
    JobBudgetSpans: [
        {
            ...baseBudgetSpan,
            id: 'b-group-1',
            job_number: '123123-01',
            name: 'Alpha budget',
        },
        {
            ...baseBudgetSpan,
            id: 'b-group-2',
            job_number: '123123-02',
            name: 'Beta budget',
        },
    ],
};

const dateRanges: [string, string] = ['2025-01-01', '2025-12-31'];

const onCreate = vi.fn();
const onUpdate = vi.fn();
const onDelete = vi.fn();
const onClose = vi.fn();
const onSearchRangeChange = vi.fn();
const onSetGroupingCustomBudgetMode = vi.fn().mockResolvedValue(true);

// --- Helpers ---
function renderDialog(job: UniqueJob = baseJob) {
    return render(
        <BudgetTableDialog
            open
            onClose={onClose}
            selectedJob={job}
            uniqueJobs={[baseJob, { ...baseJob, JobNumber: '123123-02', Title: 'Beta' }]}
            dateRanges={dateRanges}
            onCreate={onCreate}
            onUpdate={onUpdate}
            onDelete={onDelete}
            onSearchRangeChange={onSearchRangeChange}
            onSetGroupingCustomBudgetMode={onSetGroupingCustomBudgetMode}
        />,
    );
}

function renderDialogWithJobs(
    job: UniqueJob,
    providedUniqueJobs: UniqueJob[],
) {
    return render(
        <BudgetTableDialog
            open
            onClose={onClose}
            selectedJob={job}
            uniqueJobs={providedUniqueJobs}
            dateRanges={dateRanges}
            onCreate={onCreate}
            onUpdate={onUpdate}
            onDelete={onDelete}
            onSearchRangeChange={onSearchRangeChange}
            onSetGroupingCustomBudgetMode={onSetGroupingCustomBudgetMode}
        />,
    );
}

function addBudgetRow() {
    const button = screen.getByRole('button', {
        name: /Add( New)? Budget/i,
    });
    fireEvent.click(button);
}

function fillBudgetInputs(amount: string, start: string, end: string) {
    fireEvent.change(screen.getByRole('spinbutton'), {
        target: { value: amount },
    });
    fireEvent.change(screen.getByLabelText('From date input'), {
        target: { value: start },
    });
    fireEvent.change(screen.getByLabelText('To date input'), {
        target: { value: end },
    });
}

function validateBudgetRow(
    amount: string,
    start: string,
    end: string,
): boolean {
    // must be a number
    if (!amount || isNaN(Number(amount))) return false;

    // cannot be zero
    if (Number(amount) === 0) return false;

    // cannot have leading zeros
    if (/^0\d+/.test(amount)) return false;

    // dates must be valid
    const startDate = new Date(start);
    const endDate = new Date(end);
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return false;

    // start must be before end
    if (startDate >= endDate) return false;

    return true;
}

// --- Tests ---
beforeEach(() => {
    vi.clearAllMocks();
    onSetGroupingCustomBudgetMode.mockResolvedValue(true);
});

describe('BudgetTableDialog', () => {
    it('renders empty state when no budgets', () => {
        renderDialog();
        expect(screen.getByText(/No budgets found/)).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /Add Budget/i }),
        ).toBeInTheDocument();
    });

    it('renders grouped tracking chip and grouped empty state copy', () => {
        renderDialog(groupedJob);

        expect(
            screen.getByText('Tracking budgets from (01 | 02)'),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'No budgets set for these jobs - create budgets in the individual jobs to see them here',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: /Set a custom budget for this grouping/i,
            }),
        ).toBeInTheDocument();
    });

    it('renders grouped budget tooltip trigger label', () => {
        renderDialog(groupedJob);

        expect(
            screen.getByText('Tracking budgets from (01 | 02)'),
        ).toBeInTheDocument();
    });

    it('renders one table per grouped child job when aggregated', () => {
        renderDialog(groupedJobWithChildBudgets);

        const tables = screen.getAllByRole('table');
        expect(tables).toHaveLength(2);
        expect(screen.getByText('123123-01 | Alpha')).toBeInTheDocument();
        expect(screen.getByText('123123-02 | Beta')).toBeInTheDocument();
        expect(screen.getByText('Alpha budget')).toBeInTheDocument();
        expect(screen.getByText('Beta budget')).toBeInTheDocument();
    });

    it('shows child job budgets in grouped tables when grouped spans are keyed to group id', () => {
        const groupedWithGroupKeyedSpans: UniqueJob = {
            ...groupedJob,
            budget_mode: 'aggregated',
            JobNumber: ['410275-05', '410275-08'],
            JobBudgetSpans: [
                {
                    ...baseBudgetSpan,
                    id: 'group-span-1',
                    job_number: '__group__9',
                    name: 'Grouped computed span',
                },
            ],
        };

        const alphaJobWithBudget: UniqueJob = {
            ...baseJob,
            JobNumber: '410275-05',
            Title: 'Building Services',
            JobBudgetSpans: [
                {
                    ...baseBudgetSpan,
                    id: 'alpha-span-1',
                    job_number: '410275-05',
                    name: 'Services Budget',
                },
            ],
        };

        const betaJobWithBudget: UniqueJob = {
            ...baseJob,
            JobNumber: '410275-08',
            Title: 'Fire Engineering',
            JobBudgetSpans: [
                {
                    ...baseBudgetSpan,
                    id: 'beta-span-1',
                    job_number: '410275-08',
                    name: 'Fire Budget',
                },
            ],
        };

        renderDialogWithJobs(groupedWithGroupKeyedSpans, [
            alphaJobWithBudget,
            betaJobWithBudget,
        ]);

        expect(
            screen.getByText('410275-05 | Building Services'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('410275-08 | Fire Engineering'),
        ).toBeInTheDocument();
        expect(screen.getByText('Services Budget')).toBeInTheDocument();
        expect(screen.getByText('Fire Budget')).toBeInTheDocument();
        expect(
            screen.queryByText('Grouped computed span'),
        ).not.toBeInTheDocument();
    });

    it('shows per-job no-budget message when only some grouped jobs have budgets', () => {
        const mixedGroupedJob: UniqueJob = {
            ...groupedJob,
            budget_mode: 'aggregated',
            JobNumber: ['410275-07', '410275-10'],
            JobBudgetSpans: [],
        };

        const sustainabilityJob: UniqueJob = {
            ...baseJob,
            JobNumber: '410275-07',
            Title: 'Sustainability',
            JobBudgetSpans: [],
        };

        const lightingJob: UniqueJob = {
            ...baseJob,
            JobNumber: '410275-10',
            Title: 'Lighting Design',
            JobBudgetSpans: [
                {
                    ...baseBudgetSpan,
                    id: 'lighting-span-1',
                    job_number: '410275-10',
                    name: 'Lighting Design | 2026-02-01-2026-05-07',
                },
            ],
        };

        renderDialogWithJobs(mixedGroupedJob, [
            sustainabilityJob,
            lightingJob,
        ]);

        expect(
            screen.getByText('410275-07 | Sustainability'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('410275-10 | Lighting Design'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('No budgets found for this job'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('Lighting Design | 2026-02-01-2026-05-07'),
        ).toBeInTheDocument();
    });

    it('does not auto-open grouped tooltip on dialog open', () => {
        renderDialog(groupedJob);

        expect(
            screen.queryByText('123123-01 | Alpha'),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByText('123123-02 | Beta'),
        ).not.toBeInTheDocument();
    });

    it('opens grouped custom budget confirmation and creates row after confirming', async () => {
        renderDialog(groupedJob);

        fireEvent.click(
            screen.getByRole('button', {
                name: /Set a custom budget for this grouping/i,
            }),
        );

        expect(
            screen.getByText(
                /Setting a budget here will ignore any budgets that have been set in jobs:/,
            ),
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', {
                name: /Yes, create a custom budget for this grouping/i,
            }),
        );

        await waitFor(() => {
            expect(onSetGroupingCustomBudgetMode).toHaveBeenCalledWith('9');
        });

        expect(await screen.findByLabelText('Amount input')).toBeInTheDocument();
    });

    it('opens grouped custom budget confirmation and does not create row when cancelled', () => {
        renderDialog(groupedJob);

        fireEvent.click(
            screen.getByRole('button', {
                name: /Set a custom budget for this grouping/i,
            }),
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: /No, I want to add budgets for individual jobs/i,
            }),
        );

        expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
        expect(
            screen.getByText(
                'No budgets set for these jobs - create budgets in the individual jobs to see them here',
            ),
        ).toBeInTheDocument();
    });

    it('can add a new budget row when there are no budgets', () => {
        renderDialog();
        addBudgetRow();

        expect(screen.getByRole('spinbutton')).toBeInTheDocument();
        expect(
            screen.getAllByLabelText(/From date input|To date input/),
        ).toHaveLength(2);

        fillBudgetInputs('10000', '2025-01-01', '2025-06-30');

        const saveButton = screen.getByLabelText('Save Budget Button');
        expect(saveButton).toBeEnabled();
    });

    it('can add a new budget row when there are existing budgets', () => {
        const jobWithBudget: UniqueJob = {
            ...baseJob,
            JobBudgetSpans: [baseBudgetSpan],
        };
        renderDialog(jobWithBudget);
        addBudgetRow();

        expect(screen.getByRole('spinbutton')).toBeInTheDocument();
        expect(
            screen.getAllByLabelText(/From date input|To date input/),
        ).toHaveLength(2);

        fillBudgetInputs('10000', '2025-01-01', '2025-06-30');

        const saveButton = screen.getByLabelText('Save Budget Button');
        expect(saveButton).toBeEnabled();
    });

    it.each([
        [
            '0',
            '2025-01-01',
            '2025-06-30',
            'Amount must be a valid number greater than 0.',
        ],
        // [
        //     '002310',
        //     '2025-01-01',
        //     '2025-06-30',
        //     'Amount must be a valid number greater than 0.',
        // ],
        [
            '125000',
            '2025-12-01',
            '2025-01-01',
            'Start date must be earlier than end date.',
        ],
        [
            '10000',
            '2025-01-01',
            '2025-01-01',
            'Start date must be earlier than end date.',
        ],
    ])(
        'shows error when saving invalid budget amount=%s start=%s end=%s',
        (amount, start, end, expectedError) => {
            renderDialog();
            addBudgetRow();
            fillBudgetInputs(amount, start, end);

            const saveButton = screen.getByLabelText('Save Budget Button');
            fireEvent.click(saveButton);

            expect(screen.getByText(expectedError)).toBeInTheDocument();
            expect(onCreate).not.toHaveBeenCalled();
        },
    );

    it('calls onCreate when saving a valid budget', () => {
        renderDialog();
        addBudgetRow();
        fireEvent.change(screen.getByLabelText('Name input'), {
            target: { value: 'New valid budget' },
        });
        fillBudgetInputs('10000', '2025-01-01', '2025-06-30');

        fireEvent.click(screen.getByLabelText('Save Budget Button'));

        expect(onCreate).toHaveBeenCalledWith(
            expect.objectContaining({
                budget_amount: 10000,
                start_date: '2025-01-01',
                end_date: '2025-06-30',
            }),
        );
    });

    // Edit existing budget
    it('can edit an existing budget', () => {
        const jobWithBudget: UniqueJob = {
            ...baseJob,
            JobBudgetSpans: [baseBudgetSpan],
        };
        renderDialog(jobWithBudget);

        const editButton = screen.getByRole('button', {
            name: /Edit budget/i,
        });
        fireEvent.click(editButton);

        const amountInput = screen.getByRole('spinbutton') as HTMLInputElement;
        expect(amountInput.value).toBe('125000');

        const fromDateInput = screen.getByLabelText(
            'From date input',
        ) as HTMLInputElement;
        expect(fromDateInput.value).toBe('2025-01-01');

        const toDateInput = screen.getByLabelText(
            'To date input',
        ) as HTMLInputElement;
        expect(toDateInput.value).toBe('2025-12-31');

        // Change values
        fillBudgetInputs('150000', '2025-02-01', '2025-11-30');

        const saveButton = screen.getByLabelText('Save Budget Button');
        expect(saveButton).toBeEnabled();

        fireEvent.click(saveButton);

        expect(onUpdate).toHaveBeenCalledWith(
            'b1',
            expect.objectContaining({
                budget_amount: 150000,
                start_date: '2025-02-01',
                end_date: '2025-11-30',
            }),
        );
    });

    // Delete existing budget
    it('can delete an existing budget', () => {
        const jobWithBudget: UniqueJob = {
            ...baseJob,
            JobBudgetSpans: [baseBudgetSpan],
        };
        renderDialog(jobWithBudget);
        const deleteButton = screen.getByLabelText('Delete Budget Button');
        fireEvent.click(deleteButton);
        const confirmButton = screen.getByRole('button', { name: /Delete/ });
        fireEvent.click(confirmButton);
        expect(onDelete).toHaveBeenCalledWith('b1');
    });

    // Populate existing row with old state if editing is cancelled
    it('cancels editing an existing budget', () => {
        const jobWithBudget: UniqueJob = {
            ...baseJob,
            JobBudgetSpans: [baseBudgetSpan],
        };
        renderDialog(jobWithBudget);

        const editButton = screen.getByLabelText('Edit Budget Button');
        fireEvent.click(editButton);

        // Change values
        fillBudgetInputs('150000', '2025-02-01', '2025-11-30');

        const cancelButton = screen.getByLabelText('Cancel Edit Button');
        fireEvent.click(cancelButton);

        // Verify original values are restored
        expect(screen.getByText('£125000')).toBeInTheDocument();
        expect(screen.getByText('01/01/2025')).toBeInTheDocument();
        expect(screen.getByText('31/12/2025')).toBeInTheDocument();
    });

    // Remove row if adding a new budget is cancelled
    it('cancels adding a new budget', () => {
        renderDialog();
        addBudgetRow();

        fillBudgetInputs('10000', '2025-01-01', '2025-06-30');
        const cancelButton = screen.getByLabelText('Cancel Edit Button');
        fireEvent.click(cancelButton);

        expect(screen.getByText(/No budgets found/)).toBeInTheDocument();
    });

    // Close dialog if click:outside or on close button
    // it('calls onClose when dialog is closed', () => {
    //     renderDialog();

    //     const closeButton = screen.getByRole('button', { name: /close/i });
    //     fireEvent.click(closeButton);

    //     expect(onClose).toHaveBeenCalled();
    // });
});
