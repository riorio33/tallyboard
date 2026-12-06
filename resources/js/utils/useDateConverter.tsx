export const convertFinancialPeriodToDate = (financialPeriod: number) => {
    const year = Math.floor(financialPeriod / 100);
    let monthOffset = ((financialPeriod % 100) - 1 + 3) % 12;
    const adjustedYear =
        year + Math.floor(((financialPeriod % 100) - 1 + 3) / 12);
    return new Date(adjustedYear, monthOffset);
};

export const convertDateToFinancialPeriod = (date: Date): string => {
    const year = date.getFullYear();
    const month = date.getMonth() + 1; // getMonth() returns 0-based month
    const financialYear = month >= 4 ? year : year - 1;
    const financialMonth = month >= 4 ? month - 3 : month + 9;
    return `${financialYear}${financialMonth.toString().padStart(2, '0')}`;
};

export const parseDateValue = (value: string): Date | undefined => {
    if (!value) return undefined;

    const parsedDate = new Date(value);
    return Number.isNaN(parsedDate.getTime()) ? undefined : parsedDate;
};
