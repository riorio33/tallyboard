import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { vi } from 'vitest';
import { UniqueJob } from '../types/project'; // adjust path if needed
import JobGroupDialog from './JobGroupDialog'; // adjust path as needed

const GROUP_BUDGET_NOTICE_STORAGE_KEY =
    'tallyboard-hide-group-budget-notice-on-create';

describe('JobGroupDialog', () => {
    const justJobs: UniqueJob[] = [
        {
            id: '1',
            Title: 'Alpha',
            JobNumber: '123456-01',
            GroupName: null,
            Shape: 'Individual',
            ProjectNumber: '123456',
            JobBudgetSpans: [],
        },
        {
            id: '2',
            Title: 'Beta',
            JobNumber: '234567-02',
            GroupName: null,
            Shape: 'Individual',
            ProjectNumber: '234567',
            JobBudgetSpans: [],
        },
        {
            id: '3',
            Title: 'Gamma',
            JobNumber: '345678-03',
            GroupName: null,
            Shape: 'Individual',
            ProjectNumber: '345678',
            JobBudgetSpans: [],
        },
        // non-individual job (should not be rendered in the grid)
        {
            id: '4',
            Title: 'Grouped One',
            JobNumber: ['234567-01', '234567-02'],
            GroupName: 'Group 1',
            Shape: 'Grouped',
            ProjectNumber: '234567',
            JobBudgetSpans: null,
        } as any,
    ];

    const jobGroupMock = {
        id: 5,
        groupName: 'My Group',
        jobNumbers: ['123456-01', '234567-02'],
    };

    // Helper wrapper which controls the dialog open state so we can assert UI disappears
    function JobGroupDialogState(props: {
        uniqueJobs: UniqueJob[];
        jobGroup?:
            | { id: number; groupName: string; jobNumbers: string[] }
            | undefined;
        onSaveGrouping?: (groupName: string, selectedJobs: UniqueJob[]) => void;
        onEditGrouping?: (
            id: number,
            newGroupName: string,
            newSelectedJobs: UniqueJob[],
        ) => void;
    }) {
        const { uniqueJobs, jobGroup, onSaveGrouping, onEditGrouping } = props;
        const [isGroupingDialogOpen, setIsGroupingDialogOpen] = useState(true);

        return (
            <JobGroupDialog
                uniqueJobs={uniqueJobs}
                jobGroup={jobGroup}
                isGroupingDialogOpen={isGroupingDialogOpen}
                setIsGroupingDialogOpen={setIsGroupingDialogOpen}
                onSaveGrouping={onSaveGrouping}
                onEditGrouping={onEditGrouping}
            />
        );
    }

    beforeEach(() => {
        localStorage.clear();
    });

    test('renders only individual jobs (justJobs) and not grouped items', () => {
        render(<JobGroupDialogState uniqueJobs={justJobs} />);

        // Expect the three individual jobs to be rendered in the grid
        expect(screen.getByText('123456-01 | Alpha')).toBeInTheDocument();
        expect(screen.getByText('345678-03 | Gamma')).toBeInTheDocument();

        // Grouped job "Group 1" should not be listed in the individual jobs grid
        expect(screen.queryByText('Group 1')).not.toBeInTheDocument();
    });

    test('pre-selects jobs when jobGroup prop is passed (edit mode)', () => {
        render(
            <JobGroupDialogState
                uniqueJobs={justJobs}
                jobGroup={jobGroupMock}
            />
        );

        const job1Container = screen
            .getByText('123456-01 | Alpha')
            .closest('div')!;
        const job2Container = screen
            .getByText('234567-02 | Beta')
            .closest('div')!;

        const checkbox1 = within(job1Container).getByRole('checkbox');
        const checkbox2 = within(job2Container).getByRole('checkbox');

        expect(checkbox1).toHaveAttribute('aria-checked', 'true');
        expect(checkbox2).toHaveAttribute('aria-checked', 'true');
    });

    test('Save button is disabled when less than 2 jobs selected or group name is empty', async () => {
        render(<JobGroupDialogState uniqueJobs={justJobs} />);

        // Save button should be in the footer
        const saveButton = screen.getByRole('button', {
            name: /Save Grouping|Save Changes/i,
        });
        expect(saveButton).toBeDisabled();

        // Select a single job -> still disabled
        const job1Container = screen
            .getByText('123456-01 | Alpha')
            .closest('div')!;
        const checkbox1 = within(job1Container).getByRole('checkbox');
        await userEvent.click(checkbox1);
        expect(
            screen.getByRole('button', { name: /Save Grouping|Save Changes/i }),
        ).toBeDisabled();

        // Enter a group name but still only 1 job -> disabled
        await userEvent.type(
            screen.getByPlaceholderText('SMEP + Vertical Transportation'),
            'New Group',
        );
        expect(
            screen.getByRole('button', { name: /Save Grouping|Save Changes/i }),
        ).toBeDisabled();

        // Select a second job -> button becomes enabled
        const job2Container = screen
            .getByText('234567-02 | Beta')
            .closest('div')!;
        const checkbox2 = within(job2Container).getByRole('checkbox');
        await userEvent.click(checkbox2);
        expect(
            screen.getByRole('button', { name: /Save Grouping|Save Changes/i }),
        ).toBeEnabled();
    });

    test('calls onSaveGrouping with correct args and closes dialog when creating a new grouping', async () => {
        const onSaveGrouping = vi.fn();
        render(
            <JobGroupDialogState
                uniqueJobs={justJobs}
                onSaveGrouping={onSaveGrouping}
            />,
        );

        // Select two jobs
        await userEvent.click(
            within(
                screen.getByText('123456-01 | Alpha').closest('div')!,
            ).getByRole('checkbox'),
        );
        await userEvent.click(
            within(
                screen.getByText('234567-02 | Beta').closest('div')!,
            ).getByRole('checkbox'),
        );

        // Type group name
        const input = screen.getByPlaceholderText(
            'SMEP + Vertical Transportation',
        ) as HTMLInputElement;
        await userEvent.type(input, 'Awesome Group');

        // Click save
        const saveButton = screen.getByRole('button', {
            name: /Save Grouping/i,
        });
        await userEvent.click(saveButton);

        expect(
            screen.getByText('Budget tracking for this grouping'),
        ).toBeInTheDocument();

        await userEvent.click(
            screen.getByRole('button', { name: /Continue/i }),
        );

        // onSaveGrouping should be called with (groupName, selectedJobs[]). Match job numbers in call
        expect(onSaveGrouping).toHaveBeenCalledTimes(1);
        const [passedName, passedJobs] = onSaveGrouping.mock.calls[0];
        expect(passedName).toBe('Awesome Group');
        expect(Array.isArray(passedJobs)).toBe(true);
        expect(passedJobs.map((j: UniqueJob) => j.JobNumber)).toEqual(
            expect.arrayContaining(['123456-01', '234567-02']),
        );

        // Dialog should close visually because the wrapper's setIsGroupingDialogOpen is called (wrapper sets open=false)
        await waitFor(() => {
            expect(
                screen.queryByText('Create new discipline grouping'),
            ).not.toBeInTheDocument();
        });

        // Also ensure that the wrapper's setIsGroupingDialogOpen was called (we check via the fact the UI closed).
        // (If you want an explicit spy on setIsGroupingDialogOpen, create a wrapper that injects a spy. Here the UI disappearance is asserted.)
    });

    test('skips confirmation message when user opted out previously', async () => {
        localStorage.setItem(GROUP_BUDGET_NOTICE_STORAGE_KEY, 'true');

        const onSaveGrouping = vi.fn();
        render(
            <JobGroupDialogState
                uniqueJobs={justJobs}
                onSaveGrouping={onSaveGrouping}
            />,
        );

        await userEvent.click(
            within(
                screen.getByText('123456-01 | Alpha').closest('div')!,
            ).getByRole('checkbox'),
        );
        await userEvent.click(
            within(
                screen.getByText('234567-02 | Beta').closest('div')!,
            ).getByRole('checkbox'),
        );

        const input = screen.getByPlaceholderText(
            'SMEP + Vertical Transportation',
        ) as HTMLInputElement;
        await userEvent.type(input, 'No Prompt Group');

        await userEvent.click(
            screen.getByRole('button', { name: /Save Grouping/i }),
        );

        expect(onSaveGrouping).toHaveBeenCalledTimes(1);
        expect(
            screen.queryByText('Budget tracking for this grouping'),
        ).not.toBeInTheDocument();
    });

    test('calls onEditGrouping with correct args when editing an existing grouping and closes dialog', async () => {
        const onEditGrouping = vi.fn();
        render(
            <JobGroupDialogState
                uniqueJobs={justJobs}
                jobGroup={jobGroupMock}
                onEditGrouping={onEditGrouping}
            />,
        );

        // The dialog starts in edit mode: group name prefilled
        const nameInput = screen.getByDisplayValue(
            'My Group',
        ) as HTMLInputElement;
        expect(nameInput).toBeInTheDocument();

        // Change name and uncheck/check jobs to modify selection
        await userEvent.clear(nameInput);
        await userEvent.type(nameInput, 'Updated Group Name');

        // Toggle one job (unselect first, select third)
        const job1Checkbox = within(
            screen.getByText('123456-01 | Alpha').closest('div')!,
        ).getByRole('checkbox');
        await userEvent.click(job1Checkbox); // uncheck
        const job3Checkbox = within(
            screen.getByText('345678-03 | Gamma').closest('div')!,
        ).getByRole('checkbox');
        await userEvent.click(job3Checkbox); // check

        // Click Save (button should be enabled because change made)
        const saveButton = screen.getByRole('button', {
            name: /Save Changes|Save Grouping/i,
        });
        await userEvent.click(saveButton);

        // onEditGrouping called with (id, newGroupName, selectedJobs[])
        expect(onEditGrouping).toHaveBeenCalledTimes(1);
        const [passedId, passedName, passedJobs] = onEditGrouping.mock.calls[0];
        expect(passedId).toBe(jobGroupMock.id);
        expect(passedName).toBe('Updated Group Name');
        expect(Array.isArray(passedJobs)).toBe(true);
        // Expect job numbers to include the remaining selection (we toggled 123456-01 off and 345678-03 on)
        expect(passedJobs.map((j: UniqueJob) => j.JobNumber)).toEqual(
            expect.arrayContaining(['234567-02', '345678-03']),
        );

        // Dialog should visually close
        await waitFor(() => {
            expect(
                screen.queryByText('Edit discipline grouping'),
            ).not.toBeInTheDocument();
        });
    });

    test('clicking Cancel closes dialog without calling save/edit', async () => {
        const onSaveGrouping = vi.fn();
        const onEditGrouping = vi.fn();
        render(
            <JobGroupDialogState
                uniqueJobs={justJobs}
                onSaveGrouping={onSaveGrouping}
                onEditGrouping={onEditGrouping}
            />,
        );

        // Click Cancel (trash icon + Cancel text button)
        const cancelButton = screen.getByRole('button', { name: /Cancel/i });
        await userEvent.click(cancelButton);

        // Dialog should close
        await waitFor(() => {
            expect(
                screen.queryByText('Create new discipline grouping'),
            ).not.toBeInTheDocument();
        });

        // Ensure neither save nor edit was called
        expect(onSaveGrouping).not.toHaveBeenCalled();
        expect(onEditGrouping).not.toHaveBeenCalled();
    });
});
