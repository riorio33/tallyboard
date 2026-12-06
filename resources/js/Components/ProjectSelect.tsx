import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/Components/ui/command';
import { MonthPicker } from '@/Components/ui/monthpicker';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/Components/ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { CalendarIcon, SearchIcon } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { ProjectSummary, UniqueJob } from '../types/project';
import { parseDateValue } from '../utils/useDateConverter';

interface ProjectSelectProps {
    project: UniqueJob | undefined;
    start?: string;
    end?: string;
    onSearch?: (
        selectedProject: ProjectSummary,
        startDate: string,
        endDate: string,
    ) => void;
}

const threeMonthsAgo = () => {
    const date = new Date();
    date.setMonth(date.getMonth() - 3);
    date.setDate(1); // Set to first day of the month
    date.setHours(0, 0, 0, 0);
    return date;
};

const sixMonthsFromNow = () => {
    const date = new Date();
    date.setMonth(date.getMonth() + 6);
    date.setDate(1); // Set to first day of the month
    date.setHours(0, 0, 0, 0);
    return date;
};

const pad2 = (value: number) => String(value).padStart(2, '0');

const formatMonthValue = (date: Date) =>
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;

const parseMonthValue = (value: string): Date | undefined => {
    if (!value) {
        return undefined;
    }

    const [year, month] = value.split('-').map(Number);
    if (!year || !month) {
        return undefined;
    }

    return new Date(year, month - 1, 1);
};

const formatDateValue = (date: Date) =>
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const ProjectSelect: React.FC<ProjectSelectProps> = ({
    project,
    start,
    end,
    onSearch,
}) => {
    const [projectOptions, setProjectOptions] = useState<ProjectSummary[]>([]);
    const [open, setOpen] = useState(false);
    const [inputValue, setInputValue] = useState<string>('');
    const [selectedProject, setSelectedProject] =
        useState<ProjectSummary | null>(
            project?.ProjectNumber && project?.Title
                ? {
                      ProjectNumber: project.ProjectNumber,
                      Title: project.Title,
                  }
                : null,
        );
    const [startDate, setStartDate] = useState<Date | undefined>(
        start ? parseDateValue(start) : threeMonthsAgo(),
    );
    const [endDate, setEndDate] = useState<Date | undefined>(
        end ? parseDateValue(end) : sixMonthsFromNow(),
    );
    const [loading, setLoading] = useState(false);

    // Lock the search if project, start, and end dates are provided
    const [searchLocked, setSearchLocked] = useState<boolean>(
        Boolean(project && start && end),
    );

    // Debounce inputValue for searching projects
    const [debouncedInputValue, setDebouncedInputValue] = useState(inputValue);

    // useRef to track click events outside the wrapper
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handler = setTimeout(
            () => setDebouncedInputValue(inputValue),
            300,
        );
        return () => clearTimeout(handler);
    }, [inputValue]);

    useEffect(() => {
        const fetchData = async () => {
            if (debouncedInputValue.length > 2) {
                setLoading(true);
                try {
                    const url = route('tallyboard.search', {
                        q: debouncedInputValue,
                    });

                    const response = await fetch(url);
                    const data = await response.json();
                    setProjectOptions(data || []);
                } catch (error) {
                    console.error(error);
                    setProjectOptions([]);
                } finally {
                    setLoading(false);
                }
            }
        };

        fetchData();
    }, [debouncedInputValue]);

    const handleProjectChange = (_: any, value: ProjectSummary | null) => {
        setSelectedProject(value);
    };

    // You may want to use a navigation hook or prop for navigation
    const handleGoClick = () => {
        if (selectedProject && startDate && endDate) {
            const startDateString = formatDateValue(startDate);
            const endDateString = formatDateValue(endDate);

            onSearch?.(selectedProject, startDateString, endDateString);
        }
    };

    const isGoButtonDisabled =
        !selectedProject || !startDate || !endDate || startDate > endDate;

    return (
        <div ref={wrapperRef}>
            <div className={cn('flex items-center gap-2')}>
                <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>
                        <label className="inline-flex w-full items-center rounded-md border border-r border-gray-300 bg-white shadow-sm">
                            <span
                                className={cn(
                                    'flex items-center whitespace-nowrap rounded-l-md border-r border-gray-300 bg-gray-100 px-3 py-2 text-sm',
                                )}
                            >
                                Project
                            </span>
                            <div className="flex w-full items-center justify-center whitespace-nowrap rounded-sm border-0 bg-white px-3 py-2 text-left text-sm font-normal hover:bg-gray-100">
                                <span
                                    className={cn(
                                        !selectedProject &&
                                            'font-semibold text-muted-foreground',
                                    )}
                                >
                                    {selectedProject
                                        ? `${selectedProject.ProjectNumber} | ${selectedProject.Title}`
                                        : 'Search for a project name or number'}
                                </span>
                            </div>
                        </label>
                    </PopoverTrigger>

                    <PopoverContent className="w-full p-0">
                        <Command>
                            <CommandInput
                                placeholder="e.g. 410275 or Harbourside"
                                data-testid={`commandInput`}
                                value={inputValue}
                                onValueChange={(text) => {
                                    setInputValue(text);
                                    setOpen(true); // ensure popover opens when typing
                                }}
                            />

                            <CommandList>
                                {loading && (
                                    <div className="text-md flex w-full items-center justify-center p-2 text-gray-500">
                                        Loading...
                                    </div>
                                )}

                                {!loading && projectOptions.length === 0 && (
                                    <CommandEmpty>
                                        {inputValue === ''
                                            ? 'Start typing to load results'
                                            : 'No results found.'}
                                    </CommandEmpty>
                                )}

                                {!loading && projectOptions.length > 0 && (
                                    <CommandGroup>
                                        {projectOptions.map((project) => {
                                            return (
                                                <CommandItem
                                                    key={project.ProjectNumber}
                                                    data-testid={`project-${project.ProjectNumber}`} // <-- added
                                                    value={`${project.ProjectNumber} | ${project.Title}`}
                                                    onSelect={() => {
                                                        setSelectedProject(
                                                            project,
                                                        );
                                                        setOpen(false);
                                                        setInputValue(''); // optional: clear input
                                                    }}
                                                >
                                                    {`${project.ProjectNumber} | ${project.Title}`}
                                                </CommandItem>
                                            );
                                        })}
                                    </CommandGroup>
                                )}
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>

                <Popover>
                    <PopoverTrigger asChild>
                        <label className="inline-flex w-full items-center rounded-md border border-gray-300 text-sm shadow-sm">
                            <span className="flex items-center whitespace-nowrap rounded-l-md border-r border-gray-300 bg-gray-100 px-3 py-2">
                                From date
                            </span>
                            <div className="flex w-full items-center justify-center whitespace-nowrap rounded-sm border-0 bg-white px-3 py-2 text-left font-normal hover:bg-gray-100">
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {startDate ? (
                                    format(startDate, 'MMM yyyy')
                                ) : (
                                    <span>Pick a month</span>
                                )}
                            </div>
                        </label>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                        <MonthPicker
                            onMonthSelect={setStartDate}
                            selectedMonth={startDate}
                        />
                    </PopoverContent>
                </Popover>

                <Popover>
                    <PopoverTrigger asChild>
                        <label className="inline-flex w-full items-center rounded-md border border-gray-300 text-sm shadow-sm">
                            <span className="flex items-center whitespace-nowrap rounded-l-md border-r border-gray-300 bg-gray-100 px-3 py-2">
                                To date
                            </span>
                            <div className="flex w-full items-center justify-center whitespace-nowrap rounded-sm border-0 bg-white px-3 py-2 text-left font-normal hover:bg-gray-100">
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {endDate ? (
                                    format(endDate, 'MMM yyyy')
                                ) : (
                                    <span>Pick a month</span>
                                )}
                            </div>
                        </label>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                        <MonthPicker
                            onMonthSelect={setEndDate}
                            selectedMonth={endDate}
                        />
                    </PopoverContent>
                </Popover>

                <div>
                    <button
                        onClick={handleGoClick}
                        disabled={isGoButtonDisabled}
                        className={`rounded bg-teal-700 px-4 py-2 font-semibold text-white shadow transition-colors duration-150 hover:bg-teal-800 ${
                            isGoButtonDisabled
                                ? 'cursor-not-allowed opacity-50'
                                : ''
                        }`}
                    >
                        <span className="flex items-center gap-2">
                            <SearchIcon className="h-4 w-4" />
                            <span>Search</span>
                        </span>
                    </button>
                </div>

                {/* {searchLocked && (
                    <TooltipProvider delayDuration={100}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <button
                                    type="button"
                                    className="mx-3 flex items-center justify-center rounded-full p-2 text-gray-600 hover:bg-gray-200 focus:outline-none"
                                    aria-label="Clear selection"
                                    onClick={() => {
                                        setSelectedProject(null);
                                        setStartDate(undefined);
                                        setEndDate(undefined);
                                        setSearchLocked(false);
                                        setInputValue('');
                                    }}
                                >
                                    <XIcon />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                Start new search
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                )} */}
            </div>
        </div>
    );
};

export default ProjectSelect;
