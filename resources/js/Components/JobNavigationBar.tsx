import { CardTitle } from '@/Components/ui/card';
import {
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
    Tooltip as UIToolTip,
} from '@/Components/ui/tooltip';
import { ArrowLeft, ArrowRight, List, Plus } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { UniqueJob } from '../types/project';

interface JobNavigationBarProps {
    jobs: UniqueJob[];
    selectedJob: UniqueJob;
    setSelectedJob: (job: UniqueJob) => void;
    setIsGroupingDialogOpen: (isOpen: boolean) => void;
}

const JobNavigationBar: React.FC<JobNavigationBarProps> = ({
    jobs,
    selectedJob,
    setSelectedJob,
    setIsGroupingDialogOpen,
}) => {
    const [showPopover, setShowPopover] = useState(false);
    const popoverRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    // Close popover when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                popoverRef.current &&
                !popoverRef.current.contains(event.target as Node) &&
                buttonRef.current &&
                !buttonRef.current.contains(event.target as Node)
            ) {
                setShowPopover(false);
            }
        }

        if (showPopover) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showPopover]);

    useEffect(() => {
        if (jobs.length > 0 && selectedJob) {
            const currentIndex = jobs.findIndex(
                (j) => j.JobNumber === selectedJob.JobNumber,
            );
            if (currentIndex !== -1) setSelectedJob(jobs[currentIndex]);
            else setSelectedJob(jobs[0]); // fallback
        } else if (jobs.length > 0) {
            setSelectedJob(jobs[0]);
        }
    }, []);

    const currentIndex = selectedJob
        ? jobs.findIndex((job) => {
              if (
                  Array.isArray(job.JobNumber) &&
                  Array.isArray(selectedJob.JobNumber)
              ) {
                  return (
                      job.JobNumber.length === selectedJob.JobNumber.length &&
                      job.JobNumber.slice().sort().join(',') ===
                          selectedJob.JobNumber.slice().sort().join(',')
                  );
              }
              return String(job.JobNumber) === String(selectedJob.JobNumber);
          })
        : -1;

    // fallback if not found
    if (currentIndex === -1 && jobs.length > 0 && !showPopover) {
        setSelectedJob(jobs[0]); // fallback to first job or last viewed group
    }

    return (
        <TooltipProvider delayDuration={100}>
            {/* Selected Job Display */}
            <div
                className="flex w-[600px] items-center justify-between rounded-lg border border-gray-300 bg-white py-2"
                aria-label="Selected Job"
            >
                <UIToolTip>
                    <TooltipTrigger asChild>
                        <span className="inline-flex" tabIndex={0}>
                            <button
                                className="mx-2 rounded-full border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                aria-label="Previous"
                                onClick={() => {
                                    if (currentIndex > 0) {
                                        setSelectedJob(jobs[currentIndex - 1]);
                                    }
                                }}
                                disabled={currentIndex <= 0}
                            >
                                <ArrowLeft className="h-4 w-4" />
                            </button>
                        </span>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Previous Job</TooltipContent>
                </UIToolTip>
                <CardTitle className="ml-[40px] text-center text-xl font-semibold text-gray-700">
                    {selectedJob
                        ? selectedJob.Shape === 'Grouped' ||
                          selectedJob.Shape === 'Total'
                            ? selectedJob.GroupName
                            : `${selectedJob.JobNumber} ${selectedJob.Title}`
                        : 'Select a job'}
                </CardTitle>
                <div className="flex items-center">
                    <UIToolTip>
                        <TooltipTrigger asChild>
                            <span className="inline-flex" tabIndex={0}>
                                <button
                                    className="mx-2 rounded-full border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                    aria-label="Next"
                                    onClick={() => {
                                        if (currentIndex < jobs.length - 1) {
                                            setSelectedJob(
                                                jobs[currentIndex + 1],
                                            );
                                        }
                                    }}
                                    disabled={
                                        currentIndex >= jobs.length - 1 ||
                                        currentIndex === -1
                                    }
                                >
                                    <ArrowRight className="h-4 w-4" />
                                </button>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Next Job</TooltipContent>
                    </UIToolTip>
                    <UIToolTip>
                        <TooltipTrigger asChild>
                            <span className="inline-flex" tabIndex={0}>
                                <button
                                    ref={buttonRef}
                                    className="mx-2 rounded-full border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-100"
                                    aria-label="Show all jobs"
                                    onClick={() => setShowPopover((v) => !v)}
                                >
                                    <List className="h-4 w-4" />
                                </button>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                            Show all jobs
                        </TooltipContent>
                    </UIToolTip>
                </div>
            </div>

            {/* Popover */}
            <div
                ref={popoverRef}
                aria-label="Job Popover"
                className={`absolute top-full mt-2 w-1/3 transform rounded-lg border bg-white shadow-lg transition-all duration-200 ease-in-out ${showPopover ? 'z-10 translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'}`}
            >
                <ul className="max-h-96 overflow-y-auto" aria-label="Job List">
                    {jobs.length > 0 && (
                        <>
                            {jobs
                                .filter(
                                    (job) =>
                                        job.Shape === 'Grouped' ||
                                        job.Shape === 'Total',
                                )
                                .map((job, index) => {
                                    const isFirstGroupedJob = index === 0;
                                    return (
                                        <>
                                            {isFirstGroupedJob && (
                                                <li
                                                    className="sticky top-0 z-10 border-b border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-500"
                                                    key="grouped-jobs-header"
                                                >
                                                    Grouped Jobs
                                                </li>
                                            )}
                                            <li
                                                key={
                                                    Array.isArray(job.JobNumber)
                                                        ? job.JobNumber.join(
                                                              '-',
                                                          ) + job.GroupName
                                                        : job.JobNumber +
                                                          job.GroupName
                                                }
                                                className={`relative cursor-pointer py-2 pl-8 hover:bg-gray-100 ${
                                                    selectedJob.GroupName ===
                                                    job.GroupName
                                                        ? 'bg-gray-200 font-bold'
                                                        : ''
                                                }`}
                                                onClick={() => {
                                                    setSelectedJob(job);
                                                    setShowPopover(false);
                                                }}
                                            >
                                                <span className="absolute bottom-0 left-4 top-0 w-0.5 bg-gray-300"></span>
                                                {job.GroupName}
                                            </li>
                                        </>
                                    );
                                })}

                            {jobs
                                .filter((job) => job.Shape === 'Individual')
                                .map((job, index) => {
                                    const isFirstSingleJob = index === 0;

                                    return (
                                        <>
                                            {isFirstSingleJob && (
                                                <li
                                                    className="sticky top-0 z-20 border-y border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-500"
                                                    key="single-jobs-header"
                                                >
                                                    Single Jobs
                                                </li>
                                            )}
                                            <li
                                                key={
                                                    job.JobNumber +
                                                    job.Title
                                                }
                                                className={`cursor-pointer py-2 pl-8 hover:bg-gray-100 ${
                                                    selectedJob?.JobNumber ===
                                                    job.JobNumber
                                                        ? 'bg-gray-200 font-bold'
                                                        : ''
                                                }`}
                                                onClick={() => {
                                                    setSelectedJob(job);
                                                    setShowPopover(false);
                                                }}
                                            >
                                                <span className="absolute bottom-0 left-4 top-0 w-0.5 bg-gray-300"></span>
                                                {`${job.JobNumber} | ${job.Title}`}
                                            </li>
                                        </>
                                    );
                                })}
                        </>
                    )}

                    {/* --- Create new discipline grouping (Sticky Footer) --- */}
                    <li
                        className="sticky bottom-0 cursor-pointer border-t bg-white px-4 py-2 font-medium text-teal-700 hover:bg-teal-50"
                        key="create-new-group-footer"
                        onClick={() => {
                            setIsGroupingDialogOpen(true);
                        }}
                    >
                        <span className="flex items-center gap-2">
                            <Plus size={15} />
                            <p>Create new discipline grouping</p>
                        </span>
                    </li>
                </ul>
            </div>
        </TooltipProvider>
    );
};

export default JobNavigationBar;
