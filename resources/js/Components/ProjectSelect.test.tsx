// ProjectSelect.test.tsx
import {
    configure,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { UniqueJob } from '../types/project';
import ProjectSelect from './ProjectSelect';

configure({
    getElementError: (message) => new Error(message as any), // removes DOM dump
});

const mockProject: UniqueJob = {
    id: '',
    Shape: 'Individual',
    GroupName: '',
    JobNumber: '123456-01',
    ProjectNumber: '123456',
    Title: 'Test Project',
    JobBudgetSpans: [],
};

async function selectProject(number: string, title: string) {
    fireEvent.click(screen.getByText('Search for a project name or number'));
    fireEvent.change(screen.getByTestId('commandInput'), {
        target: { value: number },
    });

    const option = await screen.findByTestId(`project-${number}`);
    expect(option).toHaveTextContent(
        new RegExp(`${number} \| ${title}`),
    );

    fireEvent.click(option);

    await waitFor(() => {
        expect(
            screen.getByText(`${number} | ${title}`),
        ).toBeInTheDocument();
    });
}

describe('ProjectSelect', () => {
    beforeEach(() => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValue({
            json: async () => [
                {
                    ProjectNumber: '999999',
                    Title: 'Mocked Project',
                },
            ],
        } as Response);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('opens combobox, fetches results based on user input, and allows selecting a project', async () => {
        // initialise component with no project selected
        render(<ProjectSelect project={undefined} />);

        // use helper function to open popover, type in input, and select project
        await selectProject('999999', 'Mocked Project');

        expect(
            screen.getByText('999999 | Mocked Project'),
        ).toBeInTheDocument();
    });

    it('only enables search button when clicked with valid project and dates', async () => {
        const onSearchMock = vi.fn();
        render(<ProjectSelect project={undefined} onSearch={onSearchMock} />);

        const searchBtn = screen.getByRole('button', { name: /Search/i });

        expect(searchBtn).toBeDisabled();

        await selectProject('999999', 'Mocked Project');

        expect(searchBtn).toBeEnabled();

        fireEvent.click(searchBtn);

        await waitFor(() =>
            expect(onSearchMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    ProjectNumber: '999999',
                    Title: 'Mocked Project',
                }),
                expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
                expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            ),
        );
    });

    it('renders placeholder when no project is selected', () => {
        render(<ProjectSelect project={undefined} />);
        expect(
            screen.getByText('Search for a project name or number'),
        ).toBeInTheDocument();
    });

    it('renders given project when provided', () => {
        render(
            <ProjectSelect
                project={mockProject}
                start="2025-01-01"
                end="2025-02-01"
            />,
        );

        expect(
            screen.getByText((content) =>
                content.includes('123456 | Test Project'),
            ),
        ).toBeInTheDocument();
    });
});
