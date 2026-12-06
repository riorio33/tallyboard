import React from 'react';
import {
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { UniqueJob } from '../types/project';

interface LineGraphProps {
    periodData: any[];
    title: string;
    jobNumber: string | Array<string>;
    jobs?: UniqueJob[];
    jobGroup?:
        | {
              id: number;
              groupName: string;
              jobNumbers: string[];
          }
        | undefined;
    type: 'Total' | 'Grouped' | 'Individual';
    onEditGrouping?: (
        id: number,
        newGroupName: string,
        newSelectedJobs: UniqueJob[],
    ) => void;
    onDeleteGrouping?: (id: number) => void;
    isCumulative: boolean;
}

const LineGraph: React.FC<LineGraphProps> = ({
    periodData,
    title,
    isCumulative,
}) => {
    // Formatter function for abbreviated numbers on the Y-axis
    const formatAbbreviated = (value: number) => {
        if (value === null || value === undefined) return '0';

        const absValue = Math.abs(value);
        if (absValue >= 1e6) return `£${(value / 1e6).toFixed(1)}M`; // Millions
        if (absValue >= 1e3) return `£${(value / 1e3).toFixed(1)}k`; // Thousands
        return `£${value.toFixed(2)}`; // No abbreviation
    };

    // Formatter function for full numbers for tooltip
    const formatFullNumber = (value: number) => {
        if (value === null || value === undefined) return '£0.00'; // Handle null or undefined

        return `£${value.toLocaleString('en-UK', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;
    };

    const verticalLineDate = new Date().toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
    });

    return (
        <>
            <ResponsiveContainer width="100%" height={400}>
                <LineChart data={periodData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="Date" />
                    <YAxis tickFormatter={formatAbbreviated} />
                    <Tooltip
                        formatter={(value) => formatFullNumber(value as number)}
                    />
                    <Legend />
                    <Line
                        type="monotone"
                        dataKey={
                            isCumulative
                                ? 'SpendCumulative'
                                : 'SpendNonCumulative'
                        }
                        name="Spend"
                        stroke="#C2410C"
                    />
                    <Line
                        type="monotone"
                        dataKey={
                            isCumulative
                                ? 'BudgetCumulative'
                                : 'BudgetNonCumulative'
                        }
                        name="Budget"
                        stroke="#0F766E"
                    />
                    <Line
                        type="monotone"
                        dataKey={
                            isCumulative
                                ? 'ForecastCumulative'
                                : 'ForecastNonCumulative'
                        }
                        name="Forecast"
                        stroke="#57534E"
                        strokeDasharray="5 5"
                        connectNulls={false}
                    />
                    {title === 'Project total' && (
                        <>
                            <Line
                                type="monotone"
                                dataKey={
                                    isCumulative
                                        ? 'InvoiceCumulative'
                                        : 'InvoiceNonCumulative'
                                }
                                name="Invoicing"
                                stroke="#7C3AED"
                            />
                            <Line
                                type="monotone"
                                dataKey={
                                    isCumulative
                                        ? 'CashFlowCumulative'
                                        : 'CashFlowNonCumulative'
                                }
                                name="Cash Flow"
                                stroke="#CA8A04"
                            />
                        </>
                    )}
                    <ReferenceLine
                        x={verticalLineDate}
                        stroke="red"
                        strokeDasharray="3 3"
                    />
                </LineChart>
            </ResponsiveContainer>
        </>
    );
};

export default LineGraph;
