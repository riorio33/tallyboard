import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/Components/ui/alert-dialog';
import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { MonthPicker } from '@/Components/ui/monthpicker';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/Components/ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { CalendarIcon, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { JobBudgetSpan, UniqueJob } from '../types/project';
import { parseDateValue } from '../utils/useDateConverter';
import { BudgetTooltip } from './BudgetTooltip';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';

type BudgetTableDialogProps = {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    onClose: () => void;
    selectedJob: UniqueJob;
    uniqueJobs?: UniqueJob[];
    dateRanges: [string, string];
    onCreate: (budget: Partial<JobBudgetSpan>) => void;
    onUpdate: (id: string, budget: Partial<JobBudgetSpan>) => void;
    onDelete: (id: string) => void;
    onSearchRangeChange: (dateRange: [string, string]) => void;
    onSetGroupingCustomBudgetMode: (groupId: string) => Promise<boolean>;
    isLoading?: boolean;
};

export default function BudgetTableDialog({
    open = false,
    onOpenChange,
    onClose,
    selectedJob,
    uniqueJobs = [],
    dateRanges,
    onCreate,
    onDelete,
    onUpdate,
    onSearchRangeChange,
    onSetGroupingCustomBudgetMode,
    isLoading = false,
}: BudgetTableDialogProps) {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [localBudgets, setLocalBudgets] = useState<JobBudgetSpan[]>([]);
    const [uneditedRowState, setUneditedRowState] = useState<JobBudgetSpan>();
    const [budgetStartDate, budgetEndDate] = dateRanges;
    const [searchDateRange, setSearchDateRange] = useState<[string, string]>([
        ...dateRanges,
    ]);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [isCustomBudgetConfirmOpen, setIsCustomBudgetConfirmOpen] =
        useState(false);
    const [
        isLocallyCustomGroupedBudgetMode,
        setIsLocallyCustomGroupedBudgetMode,
    ] = useState(false);
    const isJobGrouping = selectedJob?.Shape === 'Grouped';
    const groupedBudgetMode =
        selectedJob?.budget_mode === 'custom' ? 'custom' : 'aggregated';
    const isGroupedAggregatedBudget =
        isJobGrouping &&
        groupedBudgetMode === 'aggregated' &&
        !isLocallyCustomGroupedBudgetMode;
    const groupedJobNumbers = Array.isArray(selectedJob?.JobNumber)
        ? selectedJob.JobNumber
        : [];
    const groupedJobSuffixes = groupedJobNumbers
        .map((jobNumber) => String(jobNumber).slice(-2))
        .join(' | ');
    const groupedIndividualJobs = uniqueJobs.filter(
        (job) =>
            job.Shape === 'Individual' && typeof job.JobNumber === 'string',
    );
    const groupedJobLookup = new Map(
        groupedIndividualJobs.map((job) => [String(job.JobNumber), job]),
    );
    const groupedAggregatedBudgetTables = groupedJobNumbers.map((jobNumber) => {
        const jobNumberText = String(jobNumber);
        const matchingJob = groupedJobLookup.get(jobNumberText);
        const childBudgets = Array.isArray(matchingJob?.JobBudgetSpans)
            ? matchingJob.JobBudgetSpans
            : [];

        const fallbackGroupedBudgets = localBudgets.filter(
            (budget) => String(budget.job_number) === jobNumberText,
        );

        return {
            jobNumberText,
            jobTitle: matchingJob?.Title || 'Unknown',
            budgets:
                childBudgets.length > 0 ? childBudgets : fallbackGroupedBudgets,
        };
    });
    const hasVisibleBudgets = isGroupedAggregatedBudget
        ? groupedAggregatedBudgetTables.some(
              (group) => group.budgets.length > 0,
          )
        : localBudgets.length > 0;

    // Load initial budgets into local state
    useEffect(() => {
        setLocalBudgets(selectedJob?.JobBudgetSpans || []);
    }, [selectedJob?.JobBudgetSpans]);

    useEffect(() => {
        setSearchDateRange([...dateRanges]);
    }, [dateRanges]);

    useEffect(() => {
        setIsLocallyCustomGroupedBudgetMode(false);
    }, [selectedJob?.id, selectedJob?.budget_mode]);

    // Add a temporary row for user editing
    const handleAdd = () => {
        const tempId = `temp-${Math.random().toString(36).substr(2, 9)}`;
        const budgetJobNumber =
            selectedJob?.BudgetJobNumber ?? selectedJob?.JobNumber;
        const newBudget: JobBudgetSpan = {
            id: tempId,
            job_number: budgetJobNumber,
            project_number: selectedJob?.ProjectNumber,
            name: '',
            start_date: null,
            end_date: null,
            budget_amount: null,
            currency: 'GBP',
        };
        setLocalBudgets((prev) => [...prev, newBudget]);
        setEditingId(tempId);
    };

    // Cancel editing
    const handleFieldCancel = (id: string) => {
        if (typeof id === 'string' && id.startsWith('temp-')) {
            setLocalBudgets((prev) => prev.filter((b) => b.id !== id));
        } else {
            setLocalBudgets((prev) =>
                prev.map((b) =>
                    b.id === id ? (uneditedRowState as JobBudgetSpan) : b,
                ),
            );
        }
        setEditingId(null);
        setErrorMessage(null);
    };

    // Track input changes locally
    const handleFieldChange = (
        id: string,
        field: keyof JobBudgetSpan,
        value: string | number | null,
    ) => {
        setLocalBudgets((prev) =>
            prev.map((b) => (b.id === id ? { ...b, [field]: value } : b)),
        );
    };

    // Save new or existing budget
    const handleSaveBudget = (id: string) => {
        const budget = localBudgets.find((b) => b.id === id);
        if (!budget) return;

        const amountNumber = Number(budget.budget_amount);
        if (!budget.start_date || !budget.end_date) {
            setErrorMessage('Both start and end dates must be set.');
            return;
        }
        if (budget.start_date >= budget.end_date) {
            setErrorMessage('Start date must be earlier than end date.');
            return;
        }

        if (isNaN(amountNumber) || amountNumber <= 0) {
            setErrorMessage('Amount must be a valid number greater than 0.');
            return;
        }

        if (budget.name.trim() === '') {
            setErrorMessage('Name cannot be empty.');
            return;
        }

        if (typeof id === 'string' && id.startsWith('temp-')) {
            // New row
            onCreate({
                ...budget,
                budget_amount: amountNumber,
                name:
                    budget.name ||
                    `${selectedJob.Title} | ${budget.start_date}-${budget.end_date}`,
            });
        } else {
            // Existing row
            onUpdate(id, {
                ...budget,
                budget_amount: amountNumber,
                name:
                    budget.name ||
                    `${selectedJob.Title} | ${budget.start_date}-${budget.end_date}`,
            });
        }
        setEditingId(null);
        setErrorMessage(null);
    };

    // Delete a budget
    const handleDeleteClick = (id: string) => {
        setDeleteId(id);
        setDeleteDialogOpen(true);
    };

    const confirmDelete = () => {
        if (deleteId) {
            onDelete(deleteId);
            setDeleteDialogOpen(false);
            setDeleteId(null);
        }
    };

    const handleAddCustomBudgetForGrouping = async () => {
        setIsCustomBudgetConfirmOpen(false);

        if (isGroupedAggregatedBudget && selectedJob?.id) {
            const switchedToCustom = await onSetGroupingCustomBudgetMode(
                selectedJob.id,
            );
            if (!switchedToCustom) {
                return;
            }

            setIsLocallyCustomGroupedBudgetMode(true);
            setLocalBudgets([]);
            setEditingId(null);
            setErrorMessage(null);
        }

        handleAdd();
    };

    const isSearchRangeChanged =
        searchDateRange[0] !== budgetStartDate ||
        searchDateRange[1] !== budgetEndDate;

    return (
        <Dialog open={open} modal onOpenChange={onOpenChange}>
            <DialogContent className="min-h-[25vh] max-w-4xl p-6">
                <DialogHeader>
                    <div className="flex flex-col border-b pb-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-baseline gap-2">
                                <DialogTitle className="text-xl font-semibold">
                                    Budgeting Spans
                                </DialogTitle>
                                <span className="text-sm font-medium text-slate-600">
                                    | {selectedJob?.Title}
                                </span>
                            </div>
                        </div>
                        <DialogDescription className="sr-only">
                            Manage budget spans for the selected job or job
                            grouping.
                        </DialogDescription>

                        <div className="mt-2 flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-2">
                            <div>
                                <BudgetTooltip
                                    shape={selectedJob.Shape}
                                    isGroupedAggregatedBudget={
                                        isGroupedAggregatedBudget
                                    }
                                    groupedJobSuffixes={groupedJobSuffixes}
                                    groupedJobNumbers={groupedJobNumbers}
                                    groupedIndividualJobs={
                                        groupedIndividualJobs as any
                                    }
                                />
                            </div>
                            <div className="flex flex-row items-end gap-2">
                                <label className="flex flex-row items-center gap-2 text-xs text-slate-800">
                                    <div></div>
                                    <span>From date</span>
                                    <Popover>
                                        <PopoverTrigger>
                                            <div className="flex h-9 w-full items-center rounded-md border border-slate-300 bg-white px-3 py-1 text-sm shadow-sm transition-colors hover:border-teal-500 hover:bg-slate-50">
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {parseDateValue(
                                                    searchDateRange[0],
                                                ) ? (
                                                    format(
                                                        parseDateValue(
                                                            searchDateRange[0],
                                                        ) as Date,
                                                        'MMM yyyy',
                                                    )
                                                ) : (
                                                    <span>Pick a month</span>
                                                )}
                                            </div>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <MonthPicker
                                                selectedMonth={parseDateValue(
                                                    searchDateRange[0],
                                                )}
                                                onMonthSelect={(date) => {
                                                    const formattedDate = `${format(date, 'yyyy-MM')}-01`;
                                                    setSearchDateRange(
                                                        (previous) => [
                                                            formattedDate,
                                                            previous[1],
                                                        ],
                                                    );
                                                }}
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </label>
                                <label className="flex flex-row items-center gap-2 text-xs text-slate-800">
                                    <div></div>
                                    <span>To date</span>
                                    <Popover>
                                        <PopoverTrigger>
                                            <div className="flex h-9 w-full items-center rounded-md border border-slate-300 bg-white px-3 py-1 text-sm shadow-sm transition-colors hover:border-teal-500 hover:bg-slate-50">
                                                <CalendarIcon className="mr-2 h-4 w-4" />
                                                {parseDateValue(
                                                    searchDateRange[1],
                                                ) ? (
                                                    format(
                                                        parseDateValue(
                                                            searchDateRange[1],
                                                        ) as Date,
                                                        'MMM yyyy',
                                                    )
                                                ) : (
                                                    <span>Pick a month</span>
                                                )}
                                            </div>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <MonthPicker
                                                selectedMonth={parseDateValue(
                                                    searchDateRange[1],
                                                )}
                                                onMonthSelect={(date) => {
                                                    const formattedDate = `${format(date, 'yyyy-MM')}-01`;
                                                    setSearchDateRange(
                                                        (previous) => [
                                                            previous[0],
                                                            formattedDate,
                                                        ],
                                                    );
                                                }}
                                            />
                                        </PopoverContent>
                                    </Popover>
                                </label>
                                <Button
                                    type="button"
                                    variant={
                                        isSearchRangeChanged
                                            ? 'default'
                                            : 'outline'
                                    }
                                    className="h-9"
                                    onClick={() =>
                                        onSearchRangeChange(searchDateRange)
                                    }
                                    disabled={!isSearchRangeChanged}
                                >
                                    <Search className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </div>
                </DialogHeader>

                {/* Table Body */}
                <div>
                    {hasVisibleBudgets ? (
                        isGroupedAggregatedBudget ? (
                            <div className="space-y-4">
                                {groupedAggregatedBudgetTables.map(
                                    ({ jobNumberText, jobTitle, budgets }) => {
                                        const jobBudgets = budgets;

                                        return (
                                            <div key={jobNumberText}>
                                                <div className="rounded-t-md border border-b-0 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
                                                    {jobNumberText} | {jobTitle}
                                                </div>
                                                <table className="pointer-events-none w-full table-auto border-collapse border opacity-60">
                                                    <thead className="text-left">
                                                        <tr className="bg-slate-50 text-xs text-slate-600">
                                                            <th className="border p-2">
                                                                Name
                                                            </th>
                                                            <th className="border p-2">
                                                                Amount
                                                            </th>
                                                            <th className="border p-2">
                                                                From
                                                            </th>
                                                            <th className="border p-2">
                                                                To
                                                            </th>
                                                            <th className="w-24 border p-2">
                                                                Actions
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {jobBudgets.length >
                                                        0 ? (
                                                            jobBudgets.map(
                                                                (budget) => (
                                                                    <tr
                                                                        key={
                                                                            budget.id
                                                                        }
                                                                    >
                                                                        <td className="border p-2">
                                                                            <p>
                                                                                {
                                                                                    budget.name
                                                                                }
                                                                            </p>
                                                                        </td>
                                                                        <td className="border p-2">
                                                                            <p>
                                                                                {budget.budget_amount
                                                                                    ? `£${budget.budget_amount}`
                                                                                    : ''}
                                                                            </p>
                                                                        </td>
                                                                        <td className="border p-2">
                                                                            <p>
                                                                                {budget.start_date
                                                                                    ? format(
                                                                                          new Date(
                                                                                              `${budget.start_date}T00:00:00`,
                                                                                          ),
                                                                                          'dd/MM/yyyy',
                                                                                      )
                                                                                    : ''}
                                                                            </p>
                                                                        </td>
                                                                        <td className="border p-2">
                                                                            <p>
                                                                                {budget.end_date
                                                                                    ? format(
                                                                                          new Date(
                                                                                              `${budget.end_date}T00:00:00`,
                                                                                          ),
                                                                                          'dd/MM/yyyy',
                                                                                      )
                                                                                    : ''}
                                                                            </p>
                                                                        </td>
                                                                        <td className="border p-2"></td>
                                                                    </tr>
                                                                ),
                                                            )
                                                        ) : (
                                                            <tr>
                                                                <td
                                                                    colSpan={5}
                                                                    className="border p-2 text-center text-xs text-slate-500"
                                                                >
                                                                    No budgets
                                                                    found for
                                                                    this job
                                                                </td>
                                                            </tr>
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        );
                                    },
                                )}
                            </div>
                        ) : (
                            <table
                                className={cn(
                                    'w-full table-auto border-collapse border',
                                )}
                            >
                                <thead className="text-left">
                                    <tr className="bg-slate-50 text-xs text-slate-600">
                                        <th className="border p-2">Name</th>
                                        <th className="border p-2">Amount</th>
                                        <th className="border p-2">From</th>
                                        <th className="border p-2">To</th>
                                        <th className="w-24 border p-2">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {localBudgets.map((budget) => (
                                        <tr key={budget.id}>
                                            <td className="border p-2">
                                                {editingId === budget.id ? (
                                                    <Input
                                                        type="text"
                                                        aria-label="Name input"
                                                        className="animate-blink-border border border-teal-600"
                                                        value={
                                                            budget.name || ''
                                                        }
                                                        onChange={(e) =>
                                                            handleFieldChange(
                                                                budget.id,
                                                                'name',
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                ) : (
                                                    <p>{budget.name}</p>
                                                )}
                                            </td>
                                            <td className="border p-2">
                                                {editingId === budget.id ? (
                                                    <Input
                                                        type="number"
                                                        aria-label="Amount input"
                                                        className="animate-blink-border border border-teal-600"
                                                        value={
                                                            budget.budget_amount ||
                                                            ''
                                                        }
                                                        onChange={(e) =>
                                                            handleFieldChange(
                                                                budget.id,
                                                                'budget_amount',
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                ) : (
                                                    <p>
                                                        {budget.budget_amount
                                                            ? `£${budget.budget_amount}`
                                                            : ''}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="border p-2">
                                                {editingId === budget.id ? (
                                                    <Input
                                                        type="date"
                                                        aria-label="From date input"
                                                        min={budgetStartDate}
                                                        max={budgetEndDate}
                                                        className="animate-blink-border border border-teal-600"
                                                        value={
                                                            budget.start_date ||
                                                            ''
                                                        }
                                                        onChange={(e) =>
                                                            handleFieldChange(
                                                                budget.id,
                                                                'start_date',
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                ) : (
                                                    <p>
                                                        {budget.start_date
                                                            ? format(
                                                                  new Date(
                                                                      `${budget.start_date}T00:00:00`,
                                                                  ),
                                                                  'dd/MM/yyyy',
                                                              )
                                                            : ''}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="border p-2">
                                                {editingId === budget.id ? (
                                                    <Input
                                                        type="date"
                                                        aria-label="To date input"
                                                        min={budgetStartDate}
                                                        max={budgetEndDate}
                                                        className="animate-blink-border border border-teal-600"
                                                        value={
                                                            budget.end_date ||
                                                            ''
                                                        }
                                                        onChange={(e) =>
                                                            handleFieldChange(
                                                                budget.id,
                                                                'end_date',
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                ) : (
                                                    <p>
                                                        {budget.end_date
                                                            ? format(
                                                                  new Date(
                                                                      `${budget.end_date}T00:00:00`,
                                                                  ),
                                                                  'dd/MM/yyyy',
                                                              )
                                                            : ''}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="flex justify-center gap-2 border p-2">
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    aria-label="Edit Budget Button"
                                                    onClick={() => {
                                                        setEditingId(budget.id);
                                                        setUneditedRowState(
                                                            budget,
                                                        );
                                                    }}
                                                    disabled={
                                                        editingId === budget.id
                                                    }
                                                >
                                                    <Pencil size={16} />
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    aria-label="Delete Budget Button"
                                                    onClick={() =>
                                                        handleDeleteClick(
                                                            budget.id,
                                                        )
                                                    }
                                                    disabled={
                                                        editingId === budget.id
                                                    }
                                                >
                                                    <Trash2 size={16} />
                                                </Button>
                                                <DeleteConfirmDialog
                                                    open={deleteDialogOpen}
                                                    onOpenChange={
                                                        setDeleteDialogOpen
                                                    }
                                                    onConfirm={confirmDelete}
                                                    type="budget"
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )
                    ) : (
                        <div className="flex flex-col items-center justify-center gap-1 py-10">
                            <p className="text-gray-500">
                                {isGroupedAggregatedBudget
                                    ? 'No budgets set for these jobs - create budgets in the individual jobs to see them here'
                                    : 'No budgets found for this job.'}
                            </p>
                            <Button
                                variant="outline"
                                className="mt-2"
                                onClick={() => {
                                    if (isGroupedAggregatedBudget) {
                                        setIsCustomBudgetConfirmOpen(true);
                                        return;
                                    }

                                    handleAdd();
                                }}
                            >
                                <Plus size={16} />
                                {isGroupedAggregatedBudget
                                    ? 'Set a custom budget for this grouping'
                                    : 'Add Budget'}
                            </Button>
                        </div>
                    )}
                </div>

                {/* Footer */}
                {hasVisibleBudgets && (
                    <DialogFooter className="mt-4">
                        {!editingId ? (
                            <Button
                                variant="outline"
                                onClick={() => {
                                    if (isGroupedAggregatedBudget) {
                                        setIsCustomBudgetConfirmOpen(true);
                                        return;
                                    }

                                    handleAdd();
                                }}
                                aria-label="Add New Budget Button"
                            >
                                <Plus size={16} />{' '}
                                {isGroupedAggregatedBudget
                                    ? 'Set a custom budget for this grouping'
                                    : 'Add a new budget'}
                            </Button>
                        ) : (
                            <div className="flex flex-row items-center gap-1">
                                {errorMessage && (
                                    <p className="mr-2 text-sm font-semibold text-red-500">
                                        {errorMessage}
                                    </p>
                                )}
                                <Button
                                    variant="outline"
                                    aria-label="Cancel Edit Button"
                                    onClick={() => handleFieldCancel(editingId)}
                                    disabled={isGroupedAggregatedBudget}
                                >
                                    <Trash2 size={16} /> Cancel
                                </Button>
                                <Button
                                    onClick={() => handleSaveBudget(editingId)}
                                    aria-label="Save Budget Button"
                                    disabled={
                                        isGroupedAggregatedBudget ||
                                        !localBudgets.find(
                                            (b) => b.id === editingId,
                                        )?.start_date ||
                                        !localBudgets.find(
                                            (b) => b.id === editingId,
                                        )?.end_date ||
                                        !localBudgets.find(
                                            (b) => b.id === editingId,
                                        )?.budget_amount
                                    }
                                >
                                    <Plus size={16} /> Save Budget
                                </Button>
                            </div>
                        )}
                    </DialogFooter>
                )}
            </DialogContent>

            <AlertDialog
                open={isCustomBudgetConfirmOpen}
                onOpenChange={setIsCustomBudgetConfirmOpen}
            >
                <AlertDialogContent className="w-auto max-w-2xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Create custom grouped budget?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            <span className="mb-3 block">
                                Setting a budget here will ignore any budgets
                                that have been set in jobs:
                            </span>
                            <span className="mb-4 block max-h-40 overflow-y-auto rounded border p-3">
                                {groupedJobNumbers.map((jobNumber) => {
                                    const job = groupedIndividualJobs.find(
                                        (j) => j.JobNumber === jobNumber,
                                    );
                                    return (
                                        <p key={jobNumber}>
                                            {jobNumber} |{' '}
                                            {job?.Title || 'Unknown'}
                                        </p>
                                    );
                                })}
                            </span>
                            <span>
                                Are you sure you want to create a custom budget
                                for this grouping?
                            </span>
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
                        <AlertDialogCancel
                            className="whitespace-normal p-6"
                            onClick={() => setIsCustomBudgetConfirmOpen(false)}
                        >
                            No, I want to add budgets for individual jobs
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleAddCustomBudgetForGrouping}
                            className="whitespace-normal p-6"
                        >
                            Yes, create a custom budget for this grouping
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Dialog>
    );
}
