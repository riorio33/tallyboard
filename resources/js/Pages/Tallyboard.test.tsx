import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Tallyboard from './Tallyboard';

const mockUsePage = vi.fn();

vi.mock('@inertiajs/react', () => ({
    Head: ({ title }: { title: string }) => <div>{title}</div>,
    router: {
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        delete: vi.fn(),
        reload: vi.fn(),
    },
    usePage: () => mockUsePage(),
}));

vi.mock('../Layouts/AppFrame', () => ({
    default: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="app-frame">{children}</div>
    ),
}));

vi.mock('../Components/ProjectSelect', () => ({
    default: ({ project }: any) => (
        <div data-testid="project-select">{project?.JobNumber}</div>
    ),
}));

vi.mock('../Components/RecentProjects', () => ({
    default: () => <div data-testid="recent-projects" />,
}));

vi.mock('../Components/JobGroupDialog', () => ({
    default: () => <div data-testid="job-group-dialog" />,
}));

vi.mock('../Components/BudgetTableDialog', () => ({
    default: () => <div data-testid="budget-table-dialog" />,
}));

vi.mock('../Components/BudgetSpendGraphs', () => ({
    default: ({ jobs, selectedJob, setSelectedJob }: any) => {
        const individualJob = jobs.find(
            (job: any) => job.Shape === 'Individual' && job.JobNumber === '410275-02',
        );

        return (
            <div>
                <div data-testid="selected-job-id">{selectedJob?.id}</div>
                <div data-testid="selected-job-budget-count">
                    {selectedJob?.JobBudgetSpans?.length}
                </div>
                <button
                    type="button"
                    onClick={() => setSelectedJob(individualJob)}
                >
                    Select Individual Job
                </button>
            </div>
        );
    },
}));

const jobsAndGroups = [
    {
        id: 'project-total',
        Title: 'Project total',
        ProjectNumber: '410275',
        Shape: 'Total',
        JobNumber: [],
        GroupName: 'Project total',
        JobBudgetSpans: [],
    },
    {
        id: '8',
        Title: 'Core engineering',
        ProjectNumber: '410275',
        Shape: 'Grouped',
        budget_mode: 'custom',
        JobNumber: ['410275-02', '410275-05'],
        GroupName: 'Core engineering',
        JobBudgetSpans: [],
    },
    {
        id: '410275',
        Title: 'Harbourside Library',
        ProjectNumber: '410275',
        Shape: 'Individual',
        JobNumber: '410275',
        GroupName: null,
        JobBudgetSpans: [],
    },
    {
        id: '410275-02',
        Title: 'Structures',
        ProjectNumber: '410275',
        Shape: 'Individual',
        JobNumber: '410275-02',
        GroupName: null,
        JobBudgetSpans: [],
    },
];

describe('Tallyboard view query selection', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockUsePage.mockReturnValue({
            props: {
                code: '410275',
                dateRange: ['2025-12-01', '2026-03-31'],
                jobsAndGroups,
                forecastCostByJob: {},
                auth: { user: {} },
            },
        });
    });

    it('passes the project-level job, not a discipline job, to the project picker', () => {
        window.history.replaceState({}, '', '/tallyboard/410275?start=2025-12-01&end=2026-03-31');

        render(<Tallyboard />);

        expect(screen.getByTestId('project-select')).toHaveTextContent(/^410275$/);
    });

    it('hydrates selected job from view query param', async () => {
        window.history.replaceState(
            {},
            '',
            '/tallyboard/410275?start=2025-12-01&end=2026-03-31&view=group:8',
        );

        render(<Tallyboard />);

        await waitFor(() => {
            expect(screen.getByTestId('selected-job-id')).toHaveTextContent('8');
        });
    });

    it('updates view query param when selected job changes', async () => {
        window.history.replaceState(
            {},
            '',
            '/tallyboard/410275?start=2025-12-01&end=2026-03-31&view=group:8',
        );

        render(<Tallyboard />);

        await waitFor(() => {
            expect(screen.getByTestId('selected-job-id')).toHaveTextContent('8');
        });

        fireEvent.click(screen.getByRole('button', { name: /Select Individual Job/i }));

        await waitFor(() => {
            expect(screen.getByTestId('selected-job-id')).toHaveTextContent('410275-02');
            expect(window.location.search).toContain('view=job%3A410275-02');
        });
    });

    it('shows saved budget changes for the selected job when the page data refreshes', async () => {
        window.history.replaceState(
            {},
            '',
            '/tallyboard/410275?start=2025-12-01&end=2026-03-31&view=group:8',
        );

        const { rerender } = render(<Tallyboard />);

        await waitFor(() => {
            expect(
                screen.getByTestId('selected-job-budget-count'),
            ).toHaveTextContent('0');
        });

        mockUsePage.mockReturnValue({
            props: {
                code: '410275',
                dateRange: ['2025-12-01', '2026-03-31'],
                jobsAndGroups: jobsAndGroups.map((job) =>
                    job.id === '8'
                        ? { ...job, JobBudgetSpans: [{ id: '1' }] }
                        : job,
                ),
                forecastCostByJob: {},
                auth: { user: {} },
            },
        });
        rerender(<Tallyboard />);

        await waitFor(() => {
            expect(
                screen.getByTestId('selected-job-budget-count'),
            ).toHaveTextContent('1');
        });
        expect(screen.getByTestId('selected-job-id')).toHaveTextContent('8');
    });
});
