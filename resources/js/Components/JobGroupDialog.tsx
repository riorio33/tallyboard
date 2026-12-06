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
import { Checkbox } from '@/Components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { InfoIcon, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { UniqueJob } from '../types/project';

const GROUP_BUDGET_NOTICE_STORAGE_KEY =
    'tallyboard-hide-group-budget-notice-on-create';

interface JobGroupDialogProps {
    uniqueJobs: UniqueJob[];
    jobGroup?:
        | {
              id: number;
              groupName: string;
              jobNumbers: string[];
          }
        | undefined;
    isGroupingDialogOpen: boolean;
    setIsGroupingDialogOpen: (isOpen: boolean) => void;
    onSaveGrouping?: (groupName: string, selectedJobs: UniqueJob[]) => void;
    onEditGrouping?: (
        id: number,
        newGroupName: string,
        newSelectedJobs: UniqueJob[],
    ) => void;
}

const JobGroupDialog: React.FC<JobGroupDialogProps> = ({
    uniqueJobs,
    jobGroup,
    isGroupingDialogOpen,
    setIsGroupingDialogOpen,
    onSaveGrouping,
    onEditGrouping,
}) => {
    const justJobs = uniqueJobs.filter((job) => job.Shape === 'Individual');
    const [selectedJobs, setSelectedJobs] = useState<string[]>([]);
    const [groupName, setGroupName] = useState('');
    const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);
    const [skipNoticeNextTime, setSkipNoticeNextTime] = useState(false);
    const [pendingSave, setPendingSave] = useState<{
        groupName: string;
        selectedJobs: UniqueJob[];
    } | null>(null);

    // if jobGroupings exist, pre-select those jobs
    useEffect(() => {
        if (jobGroup) {
            setSelectedJobs(jobGroup.jobNumbers);
            setGroupName(jobGroup.groupName);
        }
    }, [jobGroup]);

    const handleToggleJob = (jobNumber: string) => {
        setSelectedJobs((prev) =>
            prev.includes(jobNumber)
                ? prev.filter((j) => j !== jobNumber)
                : [...prev, jobNumber],
        );
    };

    const closeAfterSave = () => {
        setSelectedJobs([]);
        setGroupName('');
        setIsGroupingDialogOpen(false);
        setIsConfirmDialogOpen(false);
        setSkipNoticeNextTime(false);
        setPendingSave(null);
    };

    const shouldSkipCreateNotice = () => {
        try {
            return (
                localStorage.getItem(GROUP_BUDGET_NOTICE_STORAGE_KEY) === 'true'
            );
        } catch {
            return false;
        }
    };

    const persistCreateNoticePreference = (value: boolean) => {
        try {
            localStorage.setItem(
                GROUP_BUDGET_NOTICE_STORAGE_KEY,
                value ? 'true' : 'false',
            );
        } catch {
            // ignore localStorage failures
        }
    };

    const handleConfirmCreateGrouping = () => {
        if (!pendingSave || !onSaveGrouping) {
            return;
        }

        if (skipNoticeNextTime) {
            persistCreateNoticePreference(true);
        }

        onSaveGrouping(pendingSave.groupName, pendingSave.selectedJobs);
        closeAfterSave();
    };

    const handleSave = () => {
        if (selectedJobs.length < 2 || !groupName.trim()) {
            return;
        }

        const selected = uniqueJobs.filter((job) =>
            selectedJobs.includes(job.JobNumber as string),
        );

        if (jobGroup && onEditGrouping) {
            onEditGrouping(jobGroup.id, groupName.trim(), selected);
            closeAfterSave();
            return;
        }

        if (!onSaveGrouping) {
            return;
        }

        if (shouldSkipCreateNotice()) {
            onSaveGrouping(groupName.trim(), selected);
            closeAfterSave();
            return;
        }

        setPendingSave({
            groupName: groupName.trim(),
            selectedJobs: selected,
        });
        setIsConfirmDialogOpen(true);
    };

    const isSaveDisabled =
        selectedJobs.length < 2 || // always require at least 2 jobs
        !groupName.trim() || // must have a name
        (jobGroup &&
            groupName === jobGroup.groupName && // name unchanged
            JSON.stringify(selectedJobs.sort()) ===
                JSON.stringify(jobGroup.jobNumbers.flat().sort())); // jobs unchanged

    return (
        <Dialog
            open={isGroupingDialogOpen}
            onOpenChange={setIsGroupingDialogOpen}
        >
            <DialogContent className="max-w-5xl">
                <DialogHeader>
                    <DialogTitle>
                        {jobGroup
                            ? 'Edit discipline grouping'
                            : 'Create new discipline grouping'}
                    </DialogTitle>
                    <DialogDescription>
                        {jobGroup
                            ? 'Modify the name or the jobs included in this grouping.'
                            : 'Select at least two jobs to include in this new grouping.'}
                    </DialogDescription>
                </DialogHeader>

                {/* Jobs grid */}
                <div className="grid max-h-80 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                    {justJobs.map((job) => (
                        <div
                            key={job.JobNumber as string}
                            className="flex items-center justify-start gap-3 rounded-md border p-2 hover:bg-gray-50"
                        >
                            <Checkbox
                                checked={selectedJobs.includes(
                                    job.JobNumber as string,
                                )}
                                onCheckedChange={() =>
                                    handleToggleJob(job.JobNumber as string)
                                }
                            />
                            <span className="text-sm font-medium">
                                {job.JobNumber} | {job.Title}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Footer with input + buttons */}
                <DialogFooter className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex w-full flex-col sm:flex-row sm:items-center sm:gap-2">
                        <Label
                            htmlFor="groupName"
                            className="text-sm font-medium"
                        >
                            Grouping name
                        </Label>
                        <Input
                            id="groupName"
                            className="sm:w-64"
                            placeholder="SMEP + Vertical Transportation"
                            value={groupName}
                            onChange={(e) => setGroupName(e.target.value)}
                        />
                    </div>

                    <div className="flex w-full justify-end gap-2 sm:w-auto">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsGroupingDialogOpen(false)}
                        >
                            <Trash2 size={16} />
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={handleSave}
                            disabled={isSaveDisabled}
                        >
                            <Plus size={16} />
                            {jobGroup ? 'Save Changes' : 'Save Grouping'}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>

            <AlertDialog
                open={isConfirmDialogOpen}
                onOpenChange={setIsConfirmDialogOpen}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Budget tracking for this grouping
                        </AlertDialogTitle>
                        <AlertDialogDescription className="flex flex-row gap-2 rounded bg-teal-700 p-3 font-semibold text-white">
                            <InfoIcon size={20} />
                            The selected jobs will use and track the existing
                            budget spans set for those individual jobs.
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    <div className="flex items-center gap-2">
                        <Checkbox
                            id="skip-group-budget-notice"
                            checked={skipNoticeNextTime}
                            onCheckedChange={(checked) =>
                                setSkipNoticeNextTime(checked === true)
                            }
                        />
                        <Label htmlFor="skip-group-budget-notice">
                            Don&apos;t show me this message again
                        </Label>
                    </div>

                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleConfirmCreateGrouping}
                        >
                            Continue
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Dialog>
    );
};

export default JobGroupDialog;
