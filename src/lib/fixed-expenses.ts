import type { FixedExpenseRecord } from "./types";

function monthIndex(year: number, month: number): number {
  return year * 12 + month;
}

function recordStartIndex(record: FixedExpenseRecord): number {
  const d = new Date(record.effectiveFrom);
  if (Number.isNaN(d.getTime())) return 0;
  return monthIndex(d.getFullYear(), d.getMonth() + 1);
}

function recordEndIndex(record: FixedExpenseRecord): number | null {
  if (!record.effectiveTo) return null;
  const d = new Date(record.effectiveTo);
  if (Number.isNaN(d.getTime())) return null;
  return monthIndex(d.getFullYear(), d.getMonth() + 1);
}

export function fixedExpenseAppliesToMonth(
  record: FixedExpenseRecord,
  year: number,
  month: number,
): boolean {
  if (!record.isActive || record.monthlyAmount <= 0) return false;
  const target = monthIndex(year, month);
  if (target < recordStartIndex(record)) return false;
  const end = recordEndIndex(record);
  if (end !== null && target > end) return false;
  return true;
}

export function monthFixedExpensesTotal(
  records: FixedExpenseRecord[],
  year: number,
  month: number,
): number {
  return records
    .filter((r) => fixedExpenseAppliesToMonth(r, year, month))
    .reduce((sum, r) => sum + r.monthlyAmount, 0);
}

export function fixedExpensesForMonth(
  records: FixedExpenseRecord[],
  year: number,
  month: number,
): FixedExpenseRecord[] {
  return records.filter((r) => fixedExpenseAppliesToMonth(r, year, month));
}