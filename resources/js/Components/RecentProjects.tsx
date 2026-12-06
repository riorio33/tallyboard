import { MonthPicker } from '@/Components/ui/monthpicker';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/Components/ui/popover';
import { format } from 'date-fns';
import {
    ArrowRightIcon,
    CalendarIcon,
    History,
    TextSearch,
} from 'lucide-react';
import React, { useState } from 'react';

type Project = {
    code: string;
    name: string;
    startDate: string;
    endDate: string;
};

type ProjectSummary = {
    ProjectNumber: string;
    Title: string;
};

interface RecentProjectsProps {
    initialProjects?: Project[];
    handleGetAllBudgets: (
        project: ProjectSummary,
        startDate: string,
        endDate: string,
    ) => void;
}

const pad2 = (value: number) => String(value).padStart(2, '0');

const parseDateValue = (value: string): Date | undefined => {
    if (!value) return undefined;

    const parsedDate = new Date(value);
    return Number.isNaN(parsedDate.getTime()) ? undefined : parsedDate;
};

const formatMonthAsDateValue = (date: Date) =>
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-01`;

const RecentProjects: React.FC<RecentProjectsProps> = ({
    handleGetAllBudgets,
}) => {
    const [recentProjects, setRecentProjects] = useState<Project[]>(() => {
        const stored = localStorage.getItem('recentProjects');
        return stored ? JSON.parse(stored) : [];
    });

    return (
        <div>
            <div className="my-4 flex flex-row items-center gap-2">
                <History className="mb-1 h-6 w-6 text-gray-700" />
                <p className="text-lg font-semibold text-slate-700">
                    Recent Projects
                </p>
            </div>

            {recentProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-4">
                    <TextSearch className="mb-2 h-10 w-10 text-gray-500" />
                    <h2 className="text-center text-xl font-semibold text-gray-500">
                        No Project Selected
                    </h2>
                    <p className="mt-1 text-center text-sm text-gray-500">
                        Jobs and budgets will appear here once a project is
                        selected above
                    </p>
                </div>
            ) : (
                <>
                    {recentProjects.map((proj) => (
                        <div
                            key={proj.code}
                            className="mb-2 flex w-[900px] flex-row items-end justify-between gap-10 rounded border border-teal-900/15 bg-teal-50 p-2 px-4 text-start shadow-lg transition-colors hover:bg-teal-100 hover:shadow-xl"
                        >
                            <div className="flex flex-col items-baseline text-start">
                                <span className="mb-2 flex flex-row items-center gap-1 text-lg font-semibold">
                                    <TextSearch className="mr-2 h-4 w-4 text-black" />
                                    <p>{proj.name}</p>
                                    <p className="ml-1 text-sm text-gray-700">
                                        {proj.code}
                                    </p>
                                </span>

                                <div className="flex w-[500px] flex-row items-center justify-between gap-4">
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <label className="inline-flex w-full items-center rounded-md border border-gray-400 bg-teal-100 text-sm shadow-sm">
                                                <span className="flex items-center whitespace-nowrap rounded-l-md border-r border-gray-400 bg-teal-100 px-3 py-2">
                                                    From date
                                                </span>
                                                <div className="flex w-full items-center justify-center rounded-sm border-0 bg-white px-3 py-2 text-left font-normal hover:bg-gray-100">
                                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                                    {parseDateValue(
                                                        proj.startDate,
                                                    ) ? (
                                                        format(
                                                            parseDateValue(
                                                                proj.startDate,
                                                            ) as Date,
                                                            'MMM yyyy',
                                                        )
                                                    ) : (
                                                        <span>
                                                            Pick a month
                                                        </span>
                                                    )}
                                                </div>
                                            </label>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <MonthPicker
                                                selectedMonth={parseDateValue(
                                                    proj.startDate,
                                                )}
                                                onMonthSelect={(date) => {
                                                    const updatedProjects =
                                                        recentProjects.map(
                                                            (p) =>
                                                                p.code ===
                                                                proj.code
                                                                    ? {
                                                                          ...p,
                                                                          startDate:
                                                                              formatMonthAsDateValue(
                                                                                  date,
                                                                              ),
                                                                      }
                                                                    : p,
                                                        );
                                                    setRecentProjects(
                                                        updatedProjects,
                                                    );
                                                }}
                                            />
                                        </PopoverContent>
                                    </Popover>

                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <label className="inline-flex w-full items-center rounded-md border border-gray-400 bg-white text-sm shadow-sm">
                                                <span className="flex items-center whitespace-nowrap rounded-l-md border-r border-gray-400 bg-teal-100 px-3 py-2">
                                                    To date
                                                </span>
                                                <div className="flex w-full items-center justify-center rounded-sm border-0 bg-white px-3 py-2 text-left font-normal hover:bg-gray-100">
                                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                                    {parseDateValue(
                                                        proj.endDate,
                                                    ) ? (
                                                        format(
                                                            parseDateValue(
                                                                proj.endDate,
                                                            ) as Date,
                                                            'MMM yyyy',
                                                        )
                                                    ) : (
                                                        <span>
                                                            Pick a month
                                                        </span>
                                                    )}
                                                </div>
                                            </label>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <MonthPicker
                                                selectedMonth={parseDateValue(
                                                    proj.endDate,
                                                )}
                                                onMonthSelect={(date) => {
                                                    const updatedProjects =
                                                        recentProjects.map(
                                                            (p) =>
                                                                p.code ===
                                                                proj.code
                                                                    ? {
                                                                          ...p,
                                                                          endDate:
                                                                              formatMonthAsDateValue(
                                                                                  date,
                                                                              ),
                                                                      }
                                                                    : p,
                                                        );
                                                    setRecentProjects(
                                                        updatedProjects,
                                                    );
                                                }}
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </div>
                            </div>
                            <button
                                className="flex flex-row items-center gap-2 rounded bg-teal-700 px-3 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800"
                                onClick={() => {
                                    handleGetAllBudgets(
                                        {
                                            ProjectNumber: proj.code,
                                            Title: proj.name,
                                        },
                                        proj.startDate,
                                        proj.endDate,
                                    );
                                }}
                            >
                                <ArrowRightIcon />
                                <p>Go To Project</p>
                            </button>
                        </div>
                    ))}
                </>
            )}
        </div>
    );
};

export default RecentProjects;
