import { calcMonthlyCategoryIncentive } from "./incentive-rules";
import { incentiveRateLabelsFromRules } from "./incentive-rules";
import type { EmployeeMonthStats } from "./calculations";
import type { AppData, Employee } from "./types";

export function asMoney(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** 급여·인센 표시용 정수 원 단위 */
export function roundMoney(value: unknown): number {
  return Math.round(asMoney(value));
}

export function calcHotelIncentive(
  employee: Employee,
  data: AppData,
  stats: EmployeeMonthStats,
): number {
  return calcMonthlyCategoryIncentive(employee, data, "hotel", stats);
}

export function calcSurrenderIncentive(
  employee: Employee,
  data: AppData,
  stats: EmployeeMonthStats,
): number {
  return calcMonthlyCategoryIncentive(employee, data, "surrender", stats);
}

export function incentiveRateLabels(employee: Employee, data: AppData) {
  return incentiveRateLabelsFromRules(employee, data);
}