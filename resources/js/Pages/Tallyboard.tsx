import { Head, router, usePage } from '@inertiajs/react';
import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import BudgetSpendGraphs from '../Components/BudgetSpendGraphs';
import BudgetTableDialog from '../Components/BudgetTableDialog';
import ExportDialog from '../Components/ExportDialog';
import JobGroupDialog from '../Components/JobGroupDialog';
import { LoadingOverlay } from '../Components/LoadingOverlay';
import ProjectSelect from '../Components/ProjectSelect';
import RecentProjects from '../Components/RecentProjects';
import SampleProjects from '../Components/SampleProjects';
import AppFrame from '../Layouts/AppFrame';
import { JobBudgetSpan, ProjectSummary, UniqueJob } from '../types/project';

const buildViewKeyFromJob = (job: UniqueJob): string => {
    if (job.Shape === 'Total') return 'total';
    if (job.Shape === 'Grouped') return `group:${job.id}`;

    const individualJobNumber = Array.isArray(job.JobNumber)
        ? job.JobNumber[0]
        : job.JobNumber;

    return `job:${individualJobNumber}`;
};

const findJobFromViewKey = (
    viewKey: string | null,
    jobsAndGroups: UniqueJob[],
): UniqueJob | undefined => {
    if (!viewKey) return undefined;

    if (viewKey === 'total') {
        return jobsAndGroups.find((job) => job.Shape === 'Total');
    }

    if (viewKey.startsWith('group:')) {
        const groupId = viewKey.slice('group:'.length);
        return jobsAndGroups.find(
            (job) => job.Shape === 'Grouped' && String(job.id) === groupId,
        );
    }

    if (viewKey.startsWith('job:')) {
        const jobNumber = viewKey.slice('job:'.length);
        return jobsAndGroups.find((job) => {
            if (job.Shape !== 'Individual') return false;
            const individualJobNumber = Array.isArray(job.JobNumber)
                ? job.JobNumber[0]
                : job.JobNumber;
            return individualJobNumber === jobNumber;
        });
    }

    return undefined;
};

const shouldAutoOpenBudgetTable = (value: string | null): boolean => {
    if (!value) return false;

    const normalized = value.toLowerCase();
    return normalized === '1' || normalized === 'true' || normalized === 'yes';
};

const Tallyboard: React.FC = () => {
    const { props } = usePage<{
        code: string;
        dateRange: [string, string];
        jobsAndGroups: UniqueJob[];
        forecastCostByJob: Record<string, Record<string, number>>;
        sampleProjects?: ProjectSummary[];
        auth: {
            user: any;
        };
    }>();
    const {
        code,
        dateRange,
        forecastCostByJob,
        jobsAndGroups = [],
        sampleProjects = [],
    } = props;
    const [startDate, endDate] = dateRange;
    const [isBudgetTableOpen, setIsBudgetTableOpen] = useState(false);
    const [isGroupingDialogOpen, setIsGroupingDialogOpen] = useState(false);
    const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isPageReloading, setIsPageReloading] = useState(false);
    const hasAppliedInitialViewFromUrl = useRef(false);
    const uniqueJobs = jobsAndGroups.filter(
        (job): job is UniqueJob => 'JobNumber' in job,
    );
    const project = uniqueJobs.find(
        (job) =>
            typeof job.JobNumber === 'string' &&
            job.JobNumber === job.ProjectNumber,
    );
    const [selectedJob, setSelectedJob] = useState<UniqueJob>(uniqueJobs[0]);

    useEffect(() => {
        if (typeof window === 'undefined' || jobsAndGroups.length === 0) {
            return;
        }

        const searchParams = new URLSearchParams(window.location.search);
        const viewKey = searchParams.get('view');
        const matchingJob = findJobFromViewKey(viewKey, jobsAndGroups);

        setSelectedJob((previousSelectedJob) => {
            const refreshedSelection = jobsAndGroups.find(
                (job) => job.id === previousSelectedJob?.id,
            );

            if (!hasAppliedInitialViewFromUrl.current) {
                hasAppliedInitialViewFromUrl.current = true;

                if (matchingJob) {
                    return matchingJob;
                }
            }

            // Take the selection from the latest props so saved changes show up without a reload.
            return refreshedSelection ?? matchingJob ?? jobsAndGroups[0];
        });
    }, [jobsAndGroups]);

    useEffect(() => {
        if (typeof window === 'undefined' || !selectedJob) {
            return;
        }

        const searchParams = new URLSearchParams(window.location.search);
        const nextViewKey = buildViewKeyFromJob(selectedJob);

        if (searchParams.get('view') === nextViewKey) {
            return;
        }

        searchParams.set('view', nextViewKey);
        const query = searchParams.toString();
        const nextUrl = query
            ? `${window.location.pathname}?${query}`
            : window.location.pathname;

        window.history.replaceState(window.history.state, '', nextUrl);
    }, [selectedJob]);

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        const searchParams = new URLSearchParams(window.location.search);
        const shouldOpen = shouldAutoOpenBudgetTable(
            searchParams.get('openBudgetTable'),
        );

        if (shouldOpen) {
            setIsBudgetTableOpen(true);
        }
    }, []);

    const handleCreateBudget = (budget: Partial<JobBudgetSpan>) => {
        const resolvedJobNumber =
            selectedJob.BudgetJobNumber ??
            (Array.isArray(selectedJob.JobNumber)
                ? selectedJob.JobNumber[0]
                : selectedJob.JobNumber);

        setIsLoading(true);
        if (!resolvedJobNumber) {
            toast.error('Failed to add budget span.');
            setIsLoading(false);
            return;
        }

        router.post(
            route('tallyboard.budget-periods.store'),
            {
                ...budget,
                job_number: resolvedJobNumber,
            },
            {
                onSuccess: () => {
                    toast.success('Budget span added.');
                    router.reload({ only: ['budgetData'] });
                },
                onError: () => {
                    toast.error('Failed to add budget span.');
                },
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const handleGetAllBudgets = (
        selectedProject: ProjectSummary,
        startDate: string,
        endDate: string,
    ) => {
        // Save to localStorage
        const recentProjects = JSON.parse(
            localStorage.getItem('recentProjects') || '[]',
        );
        const newProject = {
            code: selectedProject.ProjectNumber,
            startDate,
            endDate,
            name: selectedProject.Title, // or any other relevant info
        };
        // Avoid duplicates
        const updatedProjects = [
            newProject,
            ...recentProjects.filter((p: any) => p.code !== newProject.code),
        ].slice(0, 5); // Keep max 5 recent
        localStorage.setItem('recentProjects', JSON.stringify(updatedProjects));

        router.get(
            route('tallyboard.budget-periods.index', {
                code: selectedProject.ProjectNumber,
            }),
            {
                start: startDate,
                end: endDate,
            },
        );
    };

    const handleUpdateBudget = (id: string, budget: Partial<JobBudgetSpan>) => {
        setIsLoading(true);
        router.put(
            route('tallyboard.budget-periods.update', { id }),
            budget,
            {
                onSuccess: () => {
                    toast.success('Budget span updated.');
                    router.reload({ only: ['budgetData'] });
                },
                onError: () => {
                    toast.error('Failed to update budget span.');
                },
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const handleDeleteBudget = (id: string) => {
        setIsLoading(true);
        router.delete(
            route('tallyboard.budget-periods.destroy', { id: id }),
            {
                onSuccess: () => {
                    toast.success('Budget span deleted.');
                    router.reload({ only: ['budgetData'] });
                },
                onError: () => {
                    toast.error('Failed to delete budget span.');
                },
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const handleCreateGrouping = (
        groupName: string,
        selectedJobs: UniqueJob[],
    ) => {
        const existingGroupedIds = new Set(
            jobsAndGroups
                .filter((job) => job.Shape === 'Grouped')
                .map((job) => String(job.id)),
        );

        router.post(
            route('tallyboard.job-groupings.store'),
            {
                group_name: groupName,
                project_code: code,
                job_numbers: selectedJobs.map((job) => job.JobNumber),
                budget_mode: 'aggregated',
            },
            {
                onSuccess: (page) => {
                    const nextJobsAndGroups = ((
                        page.props as { jobsAndGroups?: UniqueJob[] }
                    ).jobsAndGroups ?? []) as UniqueJob[];

                    const createdGrouping = nextJobsAndGroups.find(
                        (job) =>
                            job.Shape === 'Grouped' &&
                            !existingGroupedIds.has(String(job.id)),
                    );

                    if (createdGrouping) {
                        setSelectedJob(createdGrouping);
                        const searchParams = new URLSearchParams(
                            window.location.search,
                        );
                        searchParams.set(
                            'view',
                            buildViewKeyFromJob(createdGrouping),
                        );
                        const query = searchParams.toString();
                        const nextUrl = query
                            ? `${window.location.pathname}?${query}`
                            : window.location.pathname;
                        window.history.replaceState(
                            window.history.state,
                            '',
                            nextUrl,
                        );
                        toast.success('Grouping created.');
                        return;
                    }

                    const fallbackGrouping = nextJobsAndGroups.find(
                        (job) =>
                            job.Shape === 'Grouped' &&
                            job.GroupName === groupName,
                    );

                    if (fallbackGrouping) {
                        setSelectedJob(fallbackGrouping);
                        const searchParams = new URLSearchParams(
                            window.location.search,
                        );
                        searchParams.set(
                            'view',
                            buildViewKeyFromJob(fallbackGrouping),
                        );
                        const query = searchParams.toString();
                        const nextUrl = query
                            ? `${window.location.pathname}?${query}`
                            : window.location.pathname;
                        window.history.replaceState(
                            window.history.state,
                            '',
                            nextUrl,
                        );
                        toast.success('Grouping created.');
                    }
                },
            },
        );
    };

    const handleEditGrouping = async (
        id: number,
        newGroupName: string,
        newSelectedJobs: UniqueJob[],
    ) => {
        const existingGrouping = jobsAndGroups.find(
            (job) => job.Shape === 'Grouped' && Number(job.id) === id,
        );

        router.put(
            route('tallyboard.job-groupings.update', id),
            {
                group_name: newGroupName,
                project_code: code,
                job_numbers: newSelectedJobs.map((job) => job.JobNumber),
                budget_mode:
                    existingGrouping?.budget_mode === 'custom'
                        ? 'custom'
                        : 'aggregated',
            },
            {
                onSuccess: () => {
                    router.reload({ only: ['jobGroupings', 'budgetData'] });
                },
            },
        );
    };

    const handleSetGroupingCustomBudgetMode = (
        groupId: string,
    ): Promise<boolean> => {
        setIsLoading(true);

        return new Promise((resolve) => {
            router.put(
                route('tallyboard.job-groupings.update', Number(groupId)),
                {
                    budget_mode: 'custom',
                },
                {
                    onSuccess: () => {
                        setSelectedJob((prev) =>
                            prev.id === groupId
                                ? { ...prev, budget_mode: 'custom' }
                                : prev,
                        );
                        toast.success('Grouping set to custom budget mode.');
                        resolve(true);
                    },
                    onError: () => {
                        toast.error('Failed to set grouped budget mode.');
                        resolve(false);
                    },
                    onFinish: () => setIsLoading(false),
                },
            );
        });
    };

    const handleDeleteGrouping = (id: number) => {
        setIsLoading(true);
        router.delete(route('tallyboard.job-groupings.destroy', id), {
            onSuccess: () => {
                router.reload({ only: ['jobGroupings', 'budgetData'] });
            },
            onFinish: () => setIsLoading(false),
        });
    };

    const handleResetGroupingBudgets = (id: number) => {
        setIsLoading(true);
        router.post(
            route('tallyboard.job-groupings.budgets.reset', id),
            {},
            {
                onSuccess: () => {
                    setSelectedJob((prev) =>
                        Number(prev.id) === id
                            ? { ...prev, budget_mode: 'aggregated' }
                            : prev,
                    );
                    toast.success(
                        'Grouped budget reset to combined job budgets.',
                    );
                    router.reload({ only: ['jobGroupings', 'budgetData'] });
                },
                onError: () => {
                    toast.error('Failed to reset grouped budget.');
                },
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const handleSearchWithNewRange = (dateRange: [string, string]) => {
        const [newStart, newEnd] = dateRange;
        const view = buildViewKeyFromJob(selectedJob);
        setIsLoading(true);

        window.location.href = route('tallyboard.budget-periods.index', {
            code,
            start: newStart,
            end: newEnd,
            view,
            openBudgetTable: 1,
        });
    };

    return (
        <AppFrame>
            <Head title="Budget tracking" />
            <LoadingOverlay isLoading={isLoading} />
            <div className="flex w-full flex-col gap-5 p-5">
                <div className="flex flex-row justify-center gap-2">
                    <div className="flex">
                        <ProjectSelect
                            project={project}
                            start={startDate}
                            end={endDate}
                            onSearch={handleGetAllBudgets}
                        />
                    </div>
                </div>

                <div className="w-full">
                    {code && code !== ':code' ? (
                        <div>
                            <div>
                                <BudgetSpendGraphs
                                    jobs={jobsAndGroups}
                                    selectedJob={selectedJob}
                                    setSelectedJob={setSelectedJob}
                                    setIsGroupingDialogOpen={
                                        setIsGroupingDialogOpen
                                    }
                                    forecastCostByJob={forecastCostByJob}
                                    dateRanges={[startDate, endDate]}
                                    onToggleBudgetTable={() =>
                                        setIsBudgetTableOpen(!isBudgetTableOpen)
                                    }
                                    onEditGrouping={handleEditGrouping}
                                    onDeleteGrouping={handleDeleteGrouping}
                                    onResetGroupingBudgets={
                                        handleResetGroupingBudgets
                                    }
                                    onToggleExportDialog={() => {
                                        setIsExportDialogOpen(
                                            !isExportDialogOpen,
                                        );
                                    }}
                                />
                            </div>

                            <div>
                                {selectedJob.Shape !== 'Total' && (
                                    <BudgetTableDialog
                                        open={isBudgetTableOpen}
                                        onOpenChange={setIsBudgetTableOpen}
                                        onClose={() =>
                                            setIsBudgetTableOpen(false)
                                        }
                                        selectedJob={selectedJob}
                                        uniqueJobs={uniqueJobs.filter(
                                            (job) =>
                                                job.Shape === 'Individual' &&
                                                typeof job.JobNumber ===
                                                    'string',
                                        )}
                                        dateRanges={[startDate, endDate]}
                                        onCreate={handleCreateBudget}
                                        onUpdate={handleUpdateBudget}
                                        onDelete={handleDeleteBudget}
                                        onSetGroupingCustomBudgetMode={
                                            handleSetGroupingCustomBudgetMode
                                        }
                                        onSearchRangeChange={
                                            handleSearchWithNewRange
                                        }
                                        isLoading={isLoading}
                                    />
                                )}
                            </div>

                            <div>
                                <ExportDialog
                                    jobs={uniqueJobs}
                                    projectCode={code}
                                    dateRange={[startDate, endDate]}
                                    open={isExportDialogOpen}
                                    onOpenChange={setIsExportDialogOpen}
                                />
                            </div>

                            <div>
                                <JobGroupDialog
                                    uniqueJobs={
                                        jobsAndGroups.filter(
                                            (job) => !job.GroupName,
                                        ) as UniqueJob[]
                                    }
                                    onSaveGrouping={handleCreateGrouping}
                                    isGroupingDialogOpen={isGroupingDialogOpen}
                                    setIsGroupingDialogOpen={
                                        setIsGroupingDialogOpen
                                    }
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-4">
                            <RecentProjects
                                handleGetAllBudgets={handleGetAllBudgets}
                            />
                            <SampleProjects
                                projects={sampleProjects}
                                onSelect={handleGetAllBudgets}
                            />
                        </div>
                    )}
                </div>
            </div>
        </AppFrame>
    );
};

export default Tallyboard;
