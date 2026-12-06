import { render, screen } from '@/lib/testUtils';
import userEvent from '@testing-library/user-event';
import RecentProjects from './RecentProjects';

describe('RecentProjects', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('shows empty state when no projects exist', () => {
        const handleGetAllBudgets = vi.fn();

        render(<RecentProjects handleGetAllBudgets={handleGetAllBudgets} />);

        expect(
            screen.getByText(/no project selected/i),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/jobs and budgets will appear here/i),
        ).toBeInTheDocument();
    });

    it('renders recent projects and navigates on click', async () => {
        const handleGetAllBudgets = vi.fn();
        const project = {
            code: 'P-001',
            name: 'Project Alpha',
            startDate: '2025-01-01',
            endDate: '2025-12-31',
        };

        localStorage.setItem('recentProjects', JSON.stringify([project]));

        render(<RecentProjects handleGetAllBudgets={handleGetAllBudgets} />);

        expect(screen.getByText(project.name)).toBeInTheDocument();
        expect(screen.getByText(project.code)).toBeInTheDocument();
        expect(screen.getByText('Jan 2025')).toBeInTheDocument();
        expect(screen.getByText('Dec 2025')).toBeInTheDocument();

        const user = userEvent.setup();
        await user.click(
            screen.getByRole('button', { name: /go to project/i }),
        );

        expect(handleGetAllBudgets).toHaveBeenCalledWith(
            {
                ProjectNumber: project.code,
                Title: project.name,
            },
            project.startDate,
            project.endDate,
        );
    });
});
