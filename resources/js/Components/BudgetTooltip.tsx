import {
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
    Tooltip as UITooltip,
} from '@/Components/ui/tooltip';
import { Info } from 'lucide-react';

interface Job {
    JobNumber: string;
    Title: string;
}

interface BudgetTooltipProps {
    shape: 'Total' | 'Grouped' | 'Individual';
    isGroupedAggregatedBudget: boolean;
    groupedJobSuffixes?: string;
    groupedJobNumbers: string[];
    groupedIndividualJobs: Job[];
}

export function BudgetTooltip({
    shape,
    isGroupedAggregatedBudget,
    groupedJobSuffixes,
    groupedJobNumbers,
    groupedIndividualJobs,
}: BudgetTooltipProps) {
    const isJobGrouping = shape === 'Grouped';
    const isTotal = shape === 'Total';
    const isIndividual = shape === 'Individual';

    const label = (() => {
        switch (shape) {
            case 'Total':
                return 'Total';
            case 'Individual':
                return 'Individual';
            case 'Grouped':
                return isGroupedAggregatedBudget && groupedJobSuffixes
                    ? `Tracking budgets from (${groupedJobSuffixes})`
                    : 'Custom Budget';
            default:
                return 'Individual';
        }
    })();

    return (
        <TooltipProvider delayDuration={100}>
            <UITooltip>
                <TooltipTrigger asChild>
                    <div className="inline-block flex items-center gap-2 self-start rounded bg-teal-700 px-2 py-1 text-sm font-medium text-white">
                        {label}
                        <Info className="h-4 w-4 cursor-pointer" />
                    </div>
                </TooltipTrigger>
                <TooltipContent side="right" className="ml-2 w-auto max-w-sm">
                    <div className="space-y-1">
                        {isTotal && (
                            <p className="text-sm">
                                This graph is showing the total budget and spend
                                across the selected project scope.
                            </p>
                        )}
                        {isIndividual && (
                            <p className="text-sm">
                                This graph is showing budget and spend for an
                                individual job.
                            </p>
                        )}
                        {isGroupedAggregatedBudget && (
                            <div className="text-sm">
                                <p>This grouping is tracking the combined budgets set in:</p>
                                <ul>
                                    {groupedJobNumbers.map((jobNumber) => {
                                        const job = groupedIndividualJobs.find(
                                            (j) => j.JobNumber === jobNumber,
                                        );
                                        return (
                                            <li key={jobNumber}>
                                                {jobNumber} |{' '}
                                                {job?.Title || 'Unknown'}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                        {isJobGrouping && !isGroupedAggregatedBudget && (
                            <p className="text-sm">
                                This grouping has a custom budget set, which
                                means any budgets set in the individual jobs
                                will be ignored. To track budgets for each job
                                individually, you can either remove the custom
                                budget or set a custom budget for each
                                individual job.
                            </p>
                        )}
                    </div>
                </TooltipContent>
            </UITooltip>
        </TooltipProvider>
    );
}
