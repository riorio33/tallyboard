import { ArrowRightIcon, FlaskConical } from 'lucide-react';
import React from 'react';
import { ProjectSummary } from '../types/project';

interface SampleProjectsProps {
    projects: ProjectSummary[];
    onSelect: (
        project: ProjectSummary,
        startDate: string,
        endDate: string,
    ) => void;
}

const firstOfMonth = (monthsFromNow: number) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() + monthsFromNow);

    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${date.getFullYear()}-${month}-01`;
};

const SampleProjects: React.FC<SampleProjectsProps> = ({
    projects,
    onSelect,
}) => {
    if (projects.length === 0) {
        return null;
    }

    return (
        <section className="w-[900px]" aria-labelledby="sample-projects">
            <div className="my-4 flex flex-row items-center gap-2">
                <FlaskConical className="mb-1 h-6 w-6 text-gray-700" />
                <h2
                    id="sample-projects"
                    className="text-lg font-semibold text-slate-700"
                >
                    Sample projects
                </h2>
            </div>
            <ul className="grid grid-cols-2 gap-2">
                {projects.map((project) => (
                    <li key={project.ProjectNumber}>
                        <button
                            type="button"
                            className="flex w-full items-center justify-between rounded border bg-card px-4 py-3 text-start shadow-sm transition-colors hover:border-teal-600 hover:bg-teal-50"
                            onClick={() =>
                                onSelect(
                                    project,
                                    firstOfMonth(-3),
                                    firstOfMonth(6),
                                )
                            }
                        >
                            <span className="flex flex-col">
                                <span className="font-semibold">
                                    {project.Title}
                                </span>
                                <span className="text-sm text-muted-foreground">
                                    {project.ProjectNumber}
                                </span>
                            </span>
                            <ArrowRightIcon className="h-4 w-4 text-teal-700" />
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
};

export default SampleProjects;
