import { Card, CardContent, CardHeader } from '@/Components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { Label } from '@/Components/ui/label';
import { Switch } from '@/Components/ui/switch';
import {
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
    Tooltip as UITooltip,
} from '@/Components/ui/tooltip';
import { CirclePlusIcon, EllipsisVerticalIcon } from 'lucide-react';
import React, { useState } from 'react';
import { GraphType, MenuItem } from '../types/charts';
import { UniqueJob } from '../types/project';
import { BudgetTooltip } from './BudgetTooltip';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';
import JobGroupDialog from './JobGroupDialog';
import JobNavigationBar from './JobNavigationBar';
import LineGraph from './LineGraph';

interface BudgetSpendGraphsProps {
    jobs: UniqueJob[];
    selectedJob: UniqueJob;
    setSelectedJob: (job: UniqueJob) => void;
    setIsGroupingDialogOpen: (isOpen: boolean) => void;
    dateRanges: [string, string];
    forecastCostByJob: Record<string, Record<string, number>>;
    onToggleBudgetTable: () => void;
    onEditGrouping: (
        id: number,
        newGroupName: string,
        newSelectedJobs: UniqueJob[],
    ) => void;
    onDeleteGrouping: (id: number) => void;
    onResetGroupingBudgets: (id: number) => void;
    onToggleExportDialog: () => void;
}

const BudgetSpendGraphs: React.FC<BudgetSpendGraphsProps> = ({
    jobs,
    selectedJob,
    setSelectedJob,
    setIsGroupingDialogOpen,
    onToggleBudgetTable,
    onEditGrouping,
    onDeleteGrouping,
    onResetGroupingBudgets,
    onToggleExportDialog,
}) => {
    const [isCumulative, setIsCumulative] = useState(true);
    const [isEditJobGroupingOpen, setIsEditJobGroupingOpen] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeleteCustomBudgetDialogOpen, setIsDeleteCustomBudgetDialogOpen] =
        useState(false);
    const isJobGrouping = selectedJob.Shape === 'Grouped';
    const isGroupedAggregatedBudget =
        isJobGrouping && selectedJob.budget_mode === 'aggregated';
    const groupedJobNumbers =
        isJobGrouping && Array.isArray(selectedJob.JobNumber)
            ? selectedJob.JobNumber
            : [];
    const groupedJobSuffixes = isJobGrouping
        ? groupedJobNumbers
              .map((num) => num.slice(-2))
              .filter((suffix, index, self) => self.indexOf(suffix) === index)
              .join(', ')
        : null;
    const groupedIndividualJobs = jobs.filter((job) => {
        const jobNumber = Array.isArray(job.JobNumber)
            ? job.JobNumber[0]
            : job.JobNumber;
        return groupedJobNumbers.includes(jobNumber);
    });

    const getDropdownMenuItems = (graphType: GraphType): MenuItem[] => {
        const onViewDetails = () =>
            alert(`Viewing details for: ${selectedJob.Title}`);

        switch (graphType) {
            case 'Total':
                return [
                    { label: 'View Details', action: onViewDetails },
                    {
                        label: 'Export to Excel',
                        action: () => onToggleExportDialog(),
                    },
                ];

            case 'Grouped':
                return [
                    { label: 'View Details', action: onViewDetails },
                    {
                        label: 'Edit Grouping',
                        action: () => setIsEditJobGroupingOpen(true),
                    },
                    {
                        label: 'Export to Excel',
                        action: () => onToggleExportDialog(),
                    },
                    ...(selectedJob.HasCustomBudgetOverride
                        ? [
                              {
                                  label: 'Delete Custom Budget',
                                  action: () =>
                                      setIsDeleteCustomBudgetDialogOpen(true),
                                  destructive: true,
                              },
                          ]
                        : []),
                    {
                        label: 'Delete Grouping',
                        action: () => setIsDeleteDialogOpen(true),
                        destructive: true,
                    },
                ];

            case 'Individual':
                return [
                    { label: 'View Details', action: onViewDetails },
                    {
                        label: 'Export to Excel',
                        action: () => onToggleExportDialog(),
                    },
                    {
                        label: 'Archive Job',
                        action: () =>
                            alert(`Archiving Job: ${selectedJob.Title}`),
                        destructive: true,
                    },
                ];

            default:
                return [];
        }
    };
    const selectedGroupedJob =
        selectedJob.Shape === 'Grouped'
            ? {
                  id: Number(selectedJob.id),
                  groupName: selectedJob.GroupName ?? selectedJob.Title,
                  jobNumbers: Array.isArray(selectedJob.JobNumber)
                      ? selectedJob.JobNumber
                      : [selectedJob.JobNumber],
              }
            : undefined;
    const dropDownMenuItems = getDropdownMenuItems(selectedJob.Shape);

    const handleDeleteGrouping = () => {
        if (selectedGroupedJob && Number.isFinite(selectedGroupedJob.id)) {
            onDeleteGrouping(selectedGroupedJob.id);
        }
        setIsDeleteDialogOpen(false);
    };

    const handleDeleteCustomBudget = () => {
        if (selectedGroupedJob && Number.isFinite(selectedGroupedJob.id)) {
            onResetGroupingBudgets(selectedGroupedJob.id);
        }
        setIsDeleteCustomBudgetDialogOpen(false);
    };

    return (
        <div className="flex flex-col gap-2">
            <Card className="max-h-[500px]">
                <CardHeader className="relative flex items-center justify-center px-6 py-2">
                    <div className="absolute left-6 top-1/2 z-10 flex -translate-y-1/3 items-center gap-2">
                        <BudgetTooltip
                            shape={selectedJob.Shape}
                            isGroupedAggregatedBudget={
                                isGroupedAggregatedBudget
                            }
                            groupedJobSuffixes={groupedJobSuffixes ?? undefined}
                            groupedJobNumbers={groupedJobNumbers}
                            groupedIndividualJobs={groupedIndividualJobs as any}
                        />
                    </div>

                    <div className="flex w-full max-w-4xl justify-center">
                        <JobNavigationBar
                            jobs={jobs}
                            selectedJob={selectedJob}
                            setSelectedJob={setSelectedJob}
                            setIsGroupingDialogOpen={setIsGroupingDialogOpen}
                        />
                    </div>

                    <div className="absolute right-6 top-1/2 z-10 flex -translate-y-1/2 items-center gap-2">
                        <TooltipProvider delayDuration={100}>
                            <UITooltip>
                                <TooltipTrigger asChild>
                                    <div className="flex items-center space-x-2">
                                        <Label
                                            htmlFor="cumulative-switch"
                                            className="text-gray-500"
                                        >
                                            {isCumulative
                                                ? 'Cumulative'
                                                : 'Non-Cumulative'}
                                        </Label>
                                        <Switch
                                            id="cumulative-switch"
                                            checked={isCumulative}
                                            onCheckedChange={setIsCumulative}
                                        />
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent side="left">
                                    {isCumulative
                                        ? 'Display non-cumulative graph?'
                                        : 'Display cumulative graph?'}
                                </TooltipContent>
                            </UITooltip>
                            <UITooltip>
                                <>
                                    <TooltipTrigger asChild>
                                        <button
                                            disabled={
                                                selectedJob.Shape === 'Total'
                                            }
                                            className={`flex items-center justify-center rounded border bg-gray-100 p-1 transition-colors ${
                                                selectedJob.Shape === 'Total'
                                                    ? 'cursor-not-allowed opacity-50'
                                                    : ''
                                            }`}
                                            onClick={onToggleBudgetTable}
                                        >
                                            <CirclePlusIcon className="h-5 w-5 text-gray-500 transition-colors duration-200 hover:text-teal-600" />
                                        </button>
                                    </TooltipTrigger>

                                    <TooltipContent side="top">
                                        Add budget for this job
                                    </TooltipContent>
                                </>
                            </UITooltip>

                            <UITooltip>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <TooltipTrigger asChild>
                                            <button className="flex items-center justify-center rounded border bg-gray-100 p-1 transition-colors">
                                                <EllipsisVerticalIcon className="h-5 w-5 text-gray-500 transition-colors duration-200 hover:text-teal-600" />
                                            </button>
                                        </TooltipTrigger>
                                    </DropdownMenuTrigger>

                                    <DropdownMenuContent
                                        className="w-56"
                                        side="bottom"
                                        align="end"
                                    >
                                        <DropdownMenuLabel>
                                            Actions
                                        </DropdownMenuLabel>

                                        {dropDownMenuItems.map(
                                            (item, index) => (
                                                <React.Fragment
                                                    key={item.label}
                                                >
                                                    {item.destructive && (
                                                        <DropdownMenuSeparator />
                                                    )}

                                                    <DropdownMenuItem
                                                        onClick={item.action}
                                                        className={
                                                            item.destructive
                                                                ? 'text-red-500 focus:bg-red-50 focus:text-red-500'
                                                                : ''
                                                        }
                                                    >
                                                        {item.label}
                                                    </DropdownMenuItem>
                                                </React.Fragment>
                                            ),
                                        )}

                                        {dropDownMenuItems.length === 0 && (
                                            <DropdownMenuItem disabled>
                                                No actions available
                                            </DropdownMenuItem>
                                        )}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                                <TooltipContent side="top">
                                    View more options
                                </TooltipContent>
                            </UITooltip>
                        </TooltipProvider>
                    </div>
                </CardHeader>

                <CardContent>
                    {selectedJob.Shape === 'Total' && (
                        <div className="mt-5">
                            <LineGraph
                                periodData={selectedJob.PeriodTotals ?? []}
                                title={`Project total`}
                                jobNumber={selectedJob.JobNumber}
                                type="Total"
                                isCumulative={isCumulative}
                            />
                        </div>
                    )}

                    {selectedJob.Shape === 'Grouped' && (
                        <div className="mt-5">
                            <LineGraph
                                periodData={selectedJob.PeriodTotals ?? []}
                                title={
                                    selectedJob.GroupName ??
                                    selectedJob.Title
                                }
                                jobNumber={selectedJob.JobNumber}
                                type="Grouped"
                                isCumulative={isCumulative}
                            />
                        </div>
                    )}

                    {selectedJob.Shape === 'Individual' && (
                        <div className="mt-5">
                            <LineGraph
                                periodData={selectedJob.PeriodTotals ?? []}
                                title={`${selectedJob.Title} (${selectedJob.JobNumber.slice(-2)})`}
                                jobNumber={selectedJob.JobNumber}
                                type="Individual"
                                isCumulative={isCumulative}
                            />
                        </div>
                    )}
                </CardContent>
            </Card>

            {selectedJob.Shape === 'Grouped' && selectedGroupedJob && (
                <JobGroupDialog
                    uniqueJobs={jobs}
                    jobGroup={selectedGroupedJob}
                    isGroupingDialogOpen={isEditJobGroupingOpen}
                    setIsGroupingDialogOpen={setIsEditJobGroupingOpen}
                    onEditGrouping={onEditGrouping}
                />
            )}

            {isDeleteDialogOpen && (
                <DeleteConfirmDialog
                    open={isDeleteDialogOpen}
                    onOpenChange={setIsDeleteDialogOpen}
                    onConfirm={handleDeleteGrouping}
                    type="grouping"
                />
            )}

            {isDeleteCustomBudgetDialogOpen && (
                <DeleteConfirmDialog
                    open={isDeleteCustomBudgetDialogOpen}
                    onOpenChange={setIsDeleteCustomBudgetDialogOpen}
                    onConfirm={handleDeleteCustomBudget}
                    type="budget"
                    title="Delete Custom Budget"
                    description="This will delete the custom grouping budget and switch the group back to the accumulated value of its contained jobs."
                    confirmLabel="Delete"
                />
            )}
        </div>
    );
};

export default BudgetSpendGraphs;
