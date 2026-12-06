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
import ExcelJS from 'exceljs';
import { Download, Trash2 } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { UniqueJob } from '../types/project';

interface ExportDialogProps {
    jobs: UniqueJob[];
    projectCode: string;
    dateRange: [string, string];
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

type TableBuildResult = {
    rows: unknown[][];
};

type PeriodColumn = {
    financialPeriod: string;
    year: number;
    month: string;
    date: Date;
};

const ExportDialog: React.FC<ExportDialogProps> = ({
    jobs,
    projectCode,
    dateRange,
    open,
    onOpenChange,
}) => {
    const [selectedJobKeys, setSelectedJobKeys] = useState<string[]>([]);
    const [fileName, setFileName] = useState('budget_export');

    const availableJobs = useMemo(() => jobs, [jobs]);
    const totalJobs = useMemo(
        () => availableJobs.filter((job) => job.Shape === 'Total'),
        [availableJobs],
    );
    const groupedJobs = useMemo(
        () => availableJobs.filter((job) => job.Shape === 'Grouped'),
        [availableJobs],
    );
    const individualJobs = useMemo(
        () => availableJobs.filter((job) => job.Shape === 'Individual'),
        [availableJobs],
    );

    const getJobSelectionKey = (job: UniqueJob): string => {
        if (job.Shape === 'Total') return 'total';
        if (job.Shape === 'Grouped') return `group:${job.id}`;

        const individualJobNumber = Array.isArray(job.JobNumber)
            ? job.JobNumber[0]
            : job.JobNumber;

        return `job:${individualJobNumber}`;
    };

    const getJobDisplay = (job: UniqueJob): string => {
        if (job.Shape === 'Individual') {
            return `${job.JobNumber} | ${job.Title}`;
        }

        if (job.Shape === 'Total') {
            return 'Project total';
        }

        if (job.Shape === 'Grouped') {
            const suffixes = Array.isArray(job.JobNumber)
                ? job.JobNumber.map((num) => String(num).slice(-2)).join(', ')
                : String(job.JobNumber).slice(-2);
            return `(${suffixes}) | ${job.Title}`;
        }

        return job.Title;
    };

    const availableJobKeys = useMemo(
        () => availableJobs.map((job) => getJobSelectionKey(job)),
        [availableJobs],
    );

    const areAllJobsSelected =
        availableJobKeys.length > 0 &&
        availableJobKeys.every((jobKey) => selectedJobKeys.includes(jobKey));

    const handleToggleJob = (jobKey: string) => {
        setSelectedJobKeys((previous) =>
            previous.includes(jobKey)
                ? previous.filter((value) => value !== jobKey)
                : [...previous, jobKey],
        );
    };

    const handleClose = () => {
        setSelectedJobKeys([]);
        onOpenChange(false);
    };

    useEffect(() => {
        if (!open) {
            return;
        }

        const [startDate, endDate] = dateRange;
        const nextDefaultName = `${projectCode}_${startDate}_${endDate}_budget_export`;
        setFileName(nextDefaultName);
    }, [open, projectCode, dateRange]);

    const parseMonthYearToDate = (value: unknown): Date | null => {
        if (typeof value !== 'string') {
            return null;
        }

        const parsed = new Date(`${value} 01`);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    };

    const toFinancialPeriodKey = (date: Date): string => {
        const calendarYear = date.getFullYear();
        const calendarMonth = date.getMonth() + 1;
        const fiscalYearStart =
            calendarMonth >= 4 ? calendarYear : calendarYear - 1;
        const monthOffsetFromApril =
            calendarMonth >= 4 ? calendarMonth - 3 : calendarMonth + 9;

        return `${fiscalYearStart}${String(monthOffsetFromApril).padStart(2, '0')}`;
    };

    const getJobTitle = (job: UniqueJob): string => {
        if (job.Shape === 'Total') {
            return 'Project total';
        }

        if (job.Shape === 'Grouped') {
            return job.GroupName ?? job.Title;
        }

        return job.Title;
    };

    const getJobNumberLabel = (job: UniqueJob): string => {
        if (job.Shape === 'Total') {
            return 'TOTAL';
        }

        if (job.Shape === 'Grouped') {
            return Array.isArray(job.JobNumber)
                ? job.JobNumber.join(', ')
                : String(job.JobNumber);
        }

        const jobNumber = Array.isArray(job.JobNumber)
            ? job.JobNumber[0]
            : job.JobNumber;
        return String(jobNumber);
    };

    const getSelectedJobs = () =>
        availableJobs.filter((job) =>
            selectedJobKeys.includes(getJobSelectionKey(job)),
        );

    const accountingNumberFormat =
        '_-[$£-en-GB]* #,##0.00_-;_-[$£-en-GB]* (#,##0.00)_-;_-[$£-en-GB]* "-"??_-;_-@_-';

    const buildTableRows = (
        title: string,
        selectedJobs: UniqueJob[],
        valueKey:
            | 'BudgetNonCumulative'
            | 'BudgetCumulative'
            | 'SpendNonCumulative'
            | 'SpendCumulative',
        sortedPeriods: PeriodColumn[],
    ): TableBuildResult => {
        const sortedJobs = [...selectedJobs].sort((a, b) => {
            const order = { Grouped: 0, Individual: 1, Total: 2 } as const;
            const shapeSort = order[a.Shape] - order[b.Shape];
            if (shapeSort !== 0) {
                return shapeSort;
            }
            return (a.GroupName ?? a.Title).localeCompare(
                b.GroupName ?? b.Title,
            );
        });

        const rows: unknown[][] = [];
        rows.push([title]);

        const periodTotals = sortedPeriods.map(() => 0);

        sortedJobs.forEach((job) => {
            const periodLookup = new Map<string, number | null | undefined>();
            (job.PeriodTotals ?? []).forEach((period) => {
                const periodDate = parseMonthYearToDate(period.Date);
                if (!periodDate) {
                    return;
                }

                periodLookup.set(
                    toFinancialPeriodKey(periodDate),
                    period[valueKey],
                );
            });

            const row: unknown[] = [
                getJobNumberLabel(job),
                getJobTitle(job),
                '',
                ...sortedPeriods.map((periodColumn, periodIndex) => {
                    const value = periodLookup.get(
                        periodColumn.financialPeriod,
                    );
                    const numericValue = Number(value ?? 0);

                    if (!Number.isNaN(numericValue)) {
                        periodTotals[periodIndex] += numericValue;
                    }

                    if (value === null || value === undefined) {
                        return 0;
                    }

                    if (Number.isNaN(numericValue)) {
                        return 0;
                    }

                    return numericValue;
                }),
            ];

            rows.push(row);
        });

        rows.push(['', 'Total', '', ...periodTotals]);

        if (rows.length === 4) {
            rows.push(['', '', '']);
        }

        return {
            rows,
        };
    };

    const handleExport = async () => {
        const selectedJobs = getSelectedJobs();

        if (selectedJobs.length === 0) {
            toast.error('No jobs selected for export.');
            return;
        }

        const [startDate, endDate] = dateRange;
        const rangeStart = new Date(startDate);
        const rangeEnd = new Date(endDate);

        if (
            Number.isNaN(rangeStart.getTime()) ||
            Number.isNaN(rangeEnd.getTime())
        ) {
            toast.error('Invalid date range for export.');
            return;
        }

        const workbook = new ExcelJS.Workbook();

        const tableTitleStyle = {
            font: {
                bold: true,
                size: 14,
            },
        };

        const borderStyle = {
            border: {
                top: { style: 'thin', color: { argb: 'FF000000' } },
                bottom: { style: 'thin', color: { argb: 'FF000000' } },
                left: { style: 'thin', color: { argb: 'FF000000' } },
                right: { style: 'thin', color: { argb: 'FF000000' } },
            },
        };

        const addSheetForJobs = (
            sheetName: string,
            jobsForSheet: UniqueJob[],
        ): boolean => {
            if (jobsForSheet.length === 0) {
                return false;
            }

            const periodMap = new Map<string, PeriodColumn>();
            jobsForSheet.forEach((job) => {
                (job.PeriodTotals ?? []).forEach((period) => {
                    const periodDate = parseMonthYearToDate(period.Date);
                    if (!periodDate) {
                        return;
                    }

                    if (periodDate < rangeStart || periodDate > rangeEnd) {
                        return;
                    }

                    const financialPeriod = toFinancialPeriodKey(periodDate);
                    periodMap.set(financialPeriod, {
                        financialPeriod,
                        year: periodDate.getFullYear(),
                        month: periodDate.toLocaleString('en-GB', {
                            month: 'short',
                        }),
                        date: periodDate,
                    });
                });
            });

            const sortedPeriods = [...periodMap.values()].sort(
                (a, b) => a.date.getTime() - b.date.getTime(),
            );

            if (sortedPeriods.length === 0) {
                return false;
            }

            const monthlyBudgetRows = buildTableRows(
                'Monthly Budget',
                jobsForSheet,
                'BudgetNonCumulative',
                sortedPeriods,
            ).rows;
            const cumulativeBudgetRows = buildTableRows(
                'Cumulative Budget',
                jobsForSheet,
                'BudgetCumulative',
                sortedPeriods,
            ).rows;
            const monthlySpendRows = buildTableRows(
                'Monthly Spend',
                jobsForSheet,
                'SpendNonCumulative',
                sortedPeriods,
            ).rows;
            const cumulativeSpendRows = buildTableRows(
                'Cumulative Spend',
                jobsForSheet,
                'SpendCumulative',
                sortedPeriods,
            ).rows;

            const globalHeaderRows: unknown[][] = [
                ['', '', '', ...sortedPeriods.map((period) => period.year)],
                ['', '', '', ...sortedPeriods.map((period) => period.month)],
                [
                    '',
                    '',
                    '',
                    ...sortedPeriods.map((period) => period.financialPeriod),
                ],
            ];

            const sheetRows: unknown[][] = [
                ...globalHeaderRows,
                [],
                ...monthlyBudgetRows,
                [],
                ...cumulativeBudgetRows,
                [],
                ...monthlySpendRows,
                [],
                ...cumulativeSpendRows,
            ];

            const monthlyBudgetStartRow = 4;
            const cumulativeBudgetStartRow =
                monthlyBudgetStartRow + monthlyBudgetRows.length + 1;
            const monthlySpendStartRow =
                cumulativeBudgetStartRow + cumulativeBudgetRows.length + 1;
            const cumulativeSpendStartRow =
                monthlySpendStartRow + monthlySpendRows.length + 1;

            const tableStarts = [
                monthlyBudgetStartRow,
                cumulativeBudgetStartRow,
                monthlySpendStartRow,
                cumulativeSpendStartRow,
            ];

            const tableLengths = [
                monthlyBudgetRows.length,
                cumulativeBudgetRows.length,
                monthlySpendRows.length,
                cumulativeSpendRows.length,
            ];

            const yearMerges: Array<{
                s: { r: number; c: number };
                e: { r: number; c: number };
            }> = [];

            let rangeStartIndex = 0;
            for (let index = 1; index <= sortedPeriods.length; index += 1) {
                const previousYear = sortedPeriods[index - 1]?.year;
                const currentYear = sortedPeriods[index]?.year;
                const isBoundary =
                    index === sortedPeriods.length ||
                    currentYear !== previousYear;

                if (!isBoundary) {
                    continue;
                }

                if (index - rangeStartIndex > 1) {
                    yearMerges.push({
                        s: { r: 0, c: 3 + rangeStartIndex },
                        e: { r: 0, c: 3 + index - 1 },
                    });
                }

                rangeStartIndex = index;
            }

            const maxColumnCount = Math.max(
                ...sheetRows.map((row) => row.length),
                2,
            );

            const worksheet = workbook.addWorksheet(sheetName, {
                views: [
                    {
                        state: 'frozen',
                        xSplit: 3,
                        ySplit: 3,
                    },
                ],
            });

            sheetRows.forEach((row) => {
                worksheet.addRow(
                    row as Array<string | number | null | undefined>,
                );
            });

            yearMerges.forEach((merge) => {
                worksheet.mergeCells(
                    merge.s.r + 1,
                    merge.s.c + 1,
                    merge.e.r + 1,
                    merge.e.c + 1,
                );
            });

            worksheet.columns = Array.from({ length: maxColumnCount }).map(
                (_, index) => {
                    if (index === 0) return { width: 20 };
                    if (index === 1) return { width: 32 };
                    if (index === 2) return { width: 10 };
                    return { width: 12 };
                },
            );

            tableStarts.forEach((tableStart, index) => {
                const titleCell = worksheet.getCell(tableStart + 1, 1);
                titleCell.font = {
                    ...(titleCell.font ?? {}),
                    ...tableTitleStyle.font,
                };

                const tableLength = tableLengths[index];
                for (
                    let row = tableStart + 2;
                    row <= tableStart + tableLength;
                    row += 1
                ) {
                    const numberCell = worksheet.getCell(row, 1);
                    const titleCell = worksheet.getCell(row, 2);

                    numberCell.border =
                        borderStyle.border as Partial<ExcelJS.Borders>;
                    titleCell.border =
                        borderStyle.border as Partial<ExcelJS.Borders>;

                    for (
                        let column = 4;
                        column <= 3 + sortedPeriods.length;
                        column += 1
                    ) {
                        const valueCell = worksheet.getCell(row, column);
                        if (typeof valueCell.value === 'number') {
                            valueCell.numFmt = accountingNumberFormat;
                        }
                    }
                }
            });

            return true;
        };

        const individualJobsForExport = selectedJobs.filter(
            (job) => job.Shape === 'Individual',
        );
        const groupedJobsForExport = selectedJobs.filter(
            (job) => job.Shape === 'Grouped',
        );

        const hasIndividualSheet = addSheetForJobs(
            'Jobs',
            individualJobsForExport,
        );
        const hasGroupedSheet = addSheetForJobs(
            'Grouped Jobs',
            groupedJobsForExport,
        );

        if (!hasIndividualSheet && !hasGroupedSheet) {
            toast.error('No period data found in the selected range.');
            return;
        }

        const resolvedFileName = fileName.trim() || 'budget_export';
        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${resolvedFileName}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        handleClose();
        toast.success('XLSX exported.');
    };

    const handleToggleAllJobs = () => {
        if (areAllJobsSelected) {
            setSelectedJobKeys([]);
            return;
        }

        setSelectedJobKeys(availableJobKeys);
    };

    const renderJobSection = (title: string, sectionJobs: UniqueJob[]) => {
        if (sectionJobs.length === 0) {
            return null;
        }

        return (
            <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {title}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {sectionJobs.map((job) => (
                        <div
                            key={getJobSelectionKey(job)}
                            className="flex items-center justify-start gap-3 rounded-md border p-2 hover:bg-gray-50"
                        >
                            <Checkbox
                                checked={selectedJobKeys.includes(
                                    getJobSelectionKey(job),
                                )}
                                onCheckedChange={() =>
                                    handleToggleJob(getJobSelectionKey(job))
                                }
                            />
                            <span className="text-sm font-medium">
                                {getJobDisplay(job)}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-5xl">
                <DialogHeader>
                    <DialogTitle>Export jobs</DialogTitle>
                    <DialogDescription>
                        Select the jobs you want to include in the export.
                    </DialogDescription>
                </DialogHeader>

                <div className="max-h-80 space-y-4 overflow-y-auto">
                    {renderJobSection('Total', totalJobs)}
                    {renderJobSection('Grouped', groupedJobs)}
                    {renderJobSection('Individual', individualJobs)}
                </div>

                <DialogFooter className="mt-4 flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                        <Input
                            value={fileName}
                            onChange={(event) =>
                                setFileName(
                                    event.target.value.replace(/\.xlsx$/i, ''),
                                )
                            }
                            placeholder="budget_export"
                            className="w-[400px]"
                        />
                        <span className="text-sm text-gray-600">.xlsx</span>
                    </div>

                    <div className="flex w-full justify-end gap-2 sm:w-auto">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleToggleAllJobs}
                            disabled={availableJobKeys.length === 0}
                        >
                            {areAllJobsSelected ? 'Deselect all' : 'Select all'}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleClose}
                        >
                            <Trash2 size={16} />
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={handleExport}
                            disabled={selectedJobKeys.length === 0}
                        >
                            <Download size={16} />
                            Export Selected
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default ExportDialog;
