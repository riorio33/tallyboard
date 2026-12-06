// JobNavigationBar.test.tsx
import {
    configure,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { UniqueJob } from '../types/project';
import JobNavigationBar from './JobNavigationBar';

configure({
    getElementError: (message) => new Error(message as any), // removes DOM dump
});

describe('JobNavigationBar', () => {
    const jobs: UniqueJob[] = [
        {
            id: 'project-total',
            Title: 'Project total',
            JobNumber: [],
            GroupName: 'Project total',
            Shape: 'Total',
            ProjectNumber: '123456', // parent project
            JobBudgetSpans: [],
        },
        {
            id: '5',
            Title: 'Group 1',
            JobNumber: ['234567-01', '234567-02', '234567-03', '234567-04'],
            GroupName: 'Group 1',
            ProjectNumber: '234567',
            Shape: 'Grouped',
            JobBudgetSpans: null,
        },
        {
            id: '3',
            Title: 'Project Alpha',
            JobNumber: '345678-03',
            GroupName: null,
            ProjectNumber: '345678',
            Shape: 'Individual',
            JobBudgetSpans: [],
        },
    ];

    let selectedJob: UniqueJob | null = jobs[0];
    const setSelectedJob = vi.fn((job: UniqueJob) => {
        selectedJob = job;
    });

    beforeEach(() => {
        selectedJob = jobs[0];
        setSelectedJob.mockClear();
    });

    it.each(jobs)('renders with selected job displayed: %s', (job) => {
        render(
            <JobNavigationBar
                jobs={jobs}
                selectedJob={job}
                setSelectedJob={setSelectedJob}
                setIsGroupingDialogOpen={() => {}}
            />,
        );

        const input = screen.getByLabelText('Selected Job');

        // Whatever string your UI renders (adjust if needed)
        const expectedLabel = Array.isArray(job.JobNumber)
            ? `${job.GroupName}`
            : `${job.JobNumber} ${job.Title}`;
        expect(within(input).getByText(expectedLabel)).toBeVisible();
    });

    it('disables Previous button on first job', () => {
        render(
            <JobNavigationBar
                jobs={jobs}
                selectedJob={jobs[0]}
                setSelectedJob={setSelectedJob}
                setIsGroupingDialogOpen={() => {}}
            />,
        );

        expect(screen.getByLabelText('Previous')).toBeDisabled();
    });

    it('navigates to next job when Next clicked', () => {
        render(
            <JobNavigationBar
                jobs={jobs}
                selectedJob={jobs[0]}
                setSelectedJob={setSelectedJob}
                setIsGroupingDialogOpen={() => {}}
            />,
        );

        fireEvent.click(screen.getByLabelText('Next'));

        expect(setSelectedJob).toHaveBeenCalledWith(jobs[1]);
    });

    it.each(jobs)('opens popover and selects a job for %s', (selectedJob) => {
        render(
            <JobNavigationBar
                jobs={jobs}
                selectedJob={selectedJob}
                setSelectedJob={setSelectedJob}
                setIsGroupingDialogOpen={() => {}}
            />,
        );

        // Open popover
        fireEvent.click(screen.getByLabelText('Show all jobs'));

        // All job labels that should appear in the popover
        const jobLabels = jobs.map((job) =>
            Array.isArray(job.JobNumber)
                ? `${job.GroupName}`
                : `${job.JobNumber} | ${job.Title}`,
        );

        screen.debug();

        const popover = screen.getByLabelText('Job Popover');

        // Assert that every job appears in the menu
        jobLabels.forEach((label) => {
            expect(within(popover).getByText(label)).toBeVisible();
        });

        // Pick the *next* job in the list (wrap around using modulus)
        const nextJob = jobs[(jobs.indexOf(selectedJob) + 1) % jobs.length];
        const nextJobLabel = Array.isArray(nextJob.JobNumber)
            ? `${nextJob.GroupName}`
            : `${nextJob.JobNumber} | ${nextJob.Title}`;

        // Click next job
        fireEvent.click(screen.getByText(nextJobLabel));
        expect(setSelectedJob).toHaveBeenCalledWith(nextJob);
    });

    it('hides popover when clicking outside', () => {
        render(
            <JobNavigationBar
                jobs={jobs}
                selectedJob={jobs[0]}
                setSelectedJob={setSelectedJob}
                setIsGroupingDialogOpen={() => {}}
            />,
        );

        // Open popover
        fireEvent.click(screen.getByLabelText('Show all jobs'));
        const popover = screen.getByLabelText('Job Popover');

        // Verify it's visible initially
        expect(popover).not.toHaveClass('opacity-0', 'pointer-events-none');

        // Click outside to close
        fireEvent.mouseDown(document);

        // Verify it's hidden
        expect(popover).toHaveClass('opacity-0', 'pointer-events-none');
    });

    it('disables Next button on last job', () => {
        render(
            <JobNavigationBar
                jobs={jobs}
                selectedJob={jobs[2]}
                setSelectedJob={setSelectedJob}
                setIsGroupingDialogOpen={() => {}}
            />,
        );

        expect(screen.getByLabelText('Next')).toBeDisabled();
    });
});

// create a test to make sure that Project total job is always rendered in popover and within the Grouped jobs list
// create a test to make sure that individual jobs are not rendered within the Grouped jobs list in the popover
// create a test to ensure that the "Create new discipline grouping" button calls setIsGroupingDialogOpen with true
