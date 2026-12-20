import { calcAdoptionDealEconomics } from "./adoption-economics";
import { monthFixedExpensesTotal } from "./fixed-expenses";
import { petTotalAcquisitionCostForRecord } from "./pet-stock-cost";
import {
  calcMonthlyCategoryIncentive,
} from "./incentive-rules";
import { employeeLiveBroadcastMonthlyBonus } from "./promotions";
import {
  estimateVatPayable,
  monthVatBreakdown,
  rangeVatBreakdown,
} from "./tax-vat";
import { resolveAdoptionSeller } from "./staff";
import type {
  AdoptionRecord,
  AppData,
  Employee,
  HotelRecord,
  PayrollAdjustment,
  SurrenderRecord,
  TaxSettings,
} from "./types";

export function calcMargin(saleAmount: number, costAmount: number): {
  margin: number;
  marginRate: number;
} {
  const sale = saleAmount || 0;
  const cost = costAmount || 0;
  const margin = sale - cost;
  const marginRate = sale > 0 ? (margin / sale) * 100 : 0;
  return { margin, marginRate };
}

export function calcHotelNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const a = new Date(checkIn);
  const b = new Date(checkOut);
  const diff = b.getTime() - a.getTime();
  return diff > 0 ? Math.ceil(diff / (1000 * 60 * 60 * 24)) : 0;
}

export function calcHotelTotal(
  nights: number,
  nightlyRate: number,
  extraCharges: number,
): number {
  return nights * nightlyRate + (extraCharges || 0);
}

export function calcSurrenderNet(managementFee: number, extraCost: number): number {
  return (managementFee || 0) - (extraCost || 0);
}

export function isInMonth(dateStr: string | null, year: number, month: number): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  return d.getFullYear() === year && d.getMonth() + 1 === month;
}

export function isInDateRange(
  dateStr: string | null,
  start: string,
  end: string,
): boolean {
  if (!dateStr) return false;
  const d = dateStr.slice(0, 10);
  return d >= start && d <= end;
}

function daysInclusive(start: string, end: string): number {
  if (!start || !end || end < start) return 0;
  const a = new Date(start);
  const b = new Date(end);
  return Math.floor((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function eachMonthInRange(
  start: string,
  end: string,
  fn: (year: number, month: number, overlapDays: number, daysInMo: number) => void,
) {
  if (end < start) return;
  let y = Number(start.slice(0, 4));
  let m = Number(start.slice(5, 7));
  const endY = Number(end.slice(0, 4));
  const endM = Number(end.slice(5, 7));
  while (y < endY || (y === endY && m <= endM)) {
    const dim = daysInMonth(y, m);
    const monthStart = `${y}-${String(m).padStart(2, "0")}-01`;
    const monthEnd = `${y}-${String(m).padStart(2, "0")}-${String(dim).padStart(2, "0")}`;
    const lo = start > monthStart ? start : monthStart;
    const hi = end < monthEnd ? end : monthEnd;
    if (lo <= hi) {
      fn(y, m, daysInclusive(lo, hi), dim);
    }
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function proratedBaseSalary(
  baseSalary: number,
  year: number,
  month: number,
  asOf: Date = new Date(),
): number {
  const salary = Number(baseSalary) || 0;
  if (salary <= 0) return 0;
  const selected = year * 12 + month;
  const current = asOf.getFullYear() * 12 + (asOf.getMonth() + 1);
  if (selected > current) return 0;
  if (selected < current) return salary;
  const totalDays = daysInMonth(year, month);
  const elapsed = Math.min(asOf.getDate(), totalDays);
  return (salary * elapsed) / totalDays;
}

export interface EmployeeMonthStats {
  adoptionCount: number;
  adoptionRevenue: number;
  adoptionMargin: number;
  productDealCount: number;
  productRevenue: number;
  productMargin: number;
  safeMedicalDealCount: number;
  safeMedicalRevenue: number;
  hotelCount: number;
  hotelRevenue: number;
  surrenderCount: number;
  surrenderRevenue: number;
  surrenderNet: number;
  totalRevenue: number;
  totalMargin: number;
}

export function employeeMonthStats(
  data: AppData,
  username: string,
  year: number,
  month: number,
): EmployeeMonthStats {
  let adoptionCount = 0;
  let adoptionRevenue = 0;
  let adoptionMargin = 0;
  let productDealCount = 0;
  let productRevenue = 0;
  let productMargin = 0;
  let safeMedicalDealCount = 0;
  let safeMedicalRevenue = 0;
  let hotelCount = 0;
  let hotelRevenue = 0;
  let surrenderCount = 0;
  let surrenderRevenue = 0;
  let surrenderNet = 0;

  for (const a of data.adoptions) {
    if (!a.saleDate || !isInMonth(a.saleDate, year, month)) continue;
    const seller = resolveAdoptionSeller(data, a);
    if (seller?.username !== username) continue;
    adoptionCount += 1;
    adoptionRevenue += a.saleAmount || 0;
    adoptionMargin += a.saleAmount - petTotalAcquisitionCostForRecord(a);
    const pSales = a.productSalesAmount || 0;
    const pCost = a.productCost || 0;
    if (pSales > 0) {
      productDealCount += 1;
      productRevenue += pSales;
      productMargin += pSales - pCost;
    }
    const safe = a.safeMedicalAmount || 0;
    if (safe > 0) {
      safeMedicalDealCount += 1;
      safeMedicalRevenue += safe;
    }
  }

  for (const h of data.hotels) {
    if (h.staffUsername !== username) continue;
    if (!isInMonth(h.checkIn, year, month)) continue;
    hotelCount += 1;
    hotelRevenue += h.totalAmount;
  }

  for (const s of data.surrenders) {
    if (s.staffUsername !== username) continue;
    if (!isInMonth(s.intakeDate, year, month)) continue;
    surrenderCount += 1;
    surrenderRevenue += s.managementFee;
    surrenderNet += calcSurrenderNet(s.managementFee, s.extraCost);
  }

  return {
    adoptionCount,
    adoptionRevenue,
    adoptionMargin,
    productDealCount,
    productRevenue,
    productMargin,
    safeMedicalDealCount,
    safeMedicalRevenue,
    hotelCount,
    hotelRevenue,
    surrenderCount,
    surrenderRevenue,
    surrenderNet,
    totalRevenue: adoptionRevenue + hotelRevenue + surrenderRevenue,
    totalMargin: adoptionMargin + hotelRevenue + surrenderNet,
  };
}

/** 분양·용품·안심메디컬 건별 정책에 따른 해당 월 인센 합계 */
export function employeeAdoptionDealIncentive(
  data: AppData,
  username: string,
  year: number,
  month: number,
): number {
  let sum = 0;
  for (const a of data.adoptions) {
    if (!a.saleDate || !isInMonth(a.saleDate, year, month)) continue;
    const seller = resolveAdoptionSeller(data, a);
    if (seller?.username !== username) continue;
    const inc = calcAdoptionDealEconomics(a, data).totalIncentive;
    const n = Number(inc);
    if (Number.isFinite(n)) sum += n;
  }
  return Math.round(sum);
}

export function calcTotalEmployeeIncentive(
  data: AppData,
  employee: Employee,
  year: number,
  month: number,
): number {
  const stats = employeeMonthStats(data, employee.username, year, month);
  const deal = employeeAdoptionDealIncentive(
    data,
    employee.username,
    year,
    month,
  );
  const hotel = calcMonthlyCategoryIncentive(
    employee,
    data,
    "hotel",
    stats,
  );
  const surrender = calcMonthlyCategoryIncentive(
    employee,
    data,
    "surrender",
    stats,
  );
  const promoMonth = employeeLiveBroadcastMonthlyBonus(
    data,
    employee.username,
    year,
    month,
  );
  const sum = Number(deal) + hotel + surrender + Number(promoMonth);
  return Number.isFinite(sum) ? Math.round(sum) : 0;
}

export function adjustmentForMonth(
  adjustments: PayrollAdjustment[],
  username: string,
  year: number,
  month: number,
): number {
  return adjustments
    .filter(
      (a) =>
        a.employeeUsername === username &&
        a.year === year &&
        a.month === month,
    )
    .reduce((s, a) => s + a.amount, 0);
}

export function calcSeverance(
  hireDate: string,
  recentMonthlyWages: number[],
  asOf: Date = new Date(),
): {
  tenureDays: number;
  /** 근속연수 (일수 ÷ 365) */
  tenureYears: number;
  avgDailyWage: number;
  estimatedSeverance: number;
  oneYearReached: boolean;
  oneYearDate: string | null;
} {
  const hire = new Date(hireDate);
  const tenureDays = Math.max(
    0,
    Math.floor((asOf.getTime() - hire.getTime()) / (1000 * 60 * 60 * 24)),
  );
  const oneYearDate = new Date(hire);
  oneYearDate.setFullYear(oneYearDate.getFullYear() + 1);
  const oneYearReached = asOf >= oneYearDate;

  const wages = recentMonthlyWages.filter((w) => w > 0);
  const avgMonthly =
    wages.length > 0
      ? wages.reduce((a, b) => a + b, 0) / wages.length
      : 0;
  /** 최근 3개월 월 임금(기본급+인센) 평균을 30일로 나눈 1일 평균임금 */
  const avgDailyWage = avgMonthly / 30;
  const tenureYears = tenureDays / 365;

  /** 1년 미만 0원 · 이상 시 근속연수 × 30일 × 1일 평균임금 */
  const estimatedSeverance = oneYearReached
    ? Math.round(tenureYears * 30 * avgDailyWage)
    : 0;

  return {
    tenureDays,
    tenureYears,
    avgDailyWage,
    estimatedSeverance,
    oneYearReached,
    oneYearDate: oneYearDate.toISOString().slice(0, 10),
  };
}

export interface DashboardTotals {
  totalRevenue: number;
  totalCost: number;
  totalVariableExpenses: number;
  totalFixedExpenses: number;
  totalExpenses: number;
  totalPayroll: number;
  operatingProfit: number;
  vatExemptRevenue: number;
  vatTaxableRevenue: number;
  vatEstimate: number;
  taxEstimate: number;
  afterTaxProfit: number;
}

export function monthDashboardTotals(
  data: AppData,
  year: number,
  month: number,
  asOf: Date = new Date(),
): DashboardTotals {
  let totalRevenue = 0;
  let totalCost = 0;

  for (const a of data.adoptions) {
    if (a.saleDate && isInMonth(a.saleDate, year, month)) {
      totalRevenue += a.saleAmount;
      totalCost += petTotalAcquisitionCostForRecord(a);
    }
  }

  for (const h of data.hotels) {
    if (isInMonth(h.checkIn, year, month)) {
      totalRevenue += h.totalAmount;
    }
  }

  for (const s of data.surrenders) {
    if (isInMonth(s.intakeDate, year, month)) {
      totalRevenue += s.managementFee;
      totalCost += s.extraCost;
    }
  }

  for (const t of data.transferSettlements ?? []) {
    if (isInMonth(t.executedAt, year, month)) {
      totalRevenue += t.revenueAmount;
    }
  }

  const totalVariableExpenses = data.expenses
    .filter((e) => isInMonth(e.expenseDate, year, month))
    .reduce((sum, e) => sum + e.amount, 0);
  const totalFixedExpenses = monthFixedExpensesTotal(
    data.fixedExpenses ?? [],
    year,
    month,
  );
  const totalExpenses = totalVariableExpenses + totalFixedExpenses;

  let totalPayroll = 0;
  for (const emp of data.employees) {
    if (!emp.isActive) continue;
    const stats = employeeMonthStats(data, emp.username, year, month);
    const incentive = calcTotalEmployeeIncentive(data, emp, year, month);
    const adj = adjustmentForMonth(data.adjustments, emp.username, year, month);
    const prorated = proratedBaseSalary(emp.baseSalary, year, month, asOf);
    totalPayroll += prorated + incentive + adj;
  }

  const operatingProfit =
    totalRevenue - totalCost - totalExpenses - totalPayroll;

  const vatBreakdown = monthVatBreakdown(data, year, month);
  const tax = estimateTaxes(data.settings, vatBreakdown, operatingProfit);

  return {
    totalRevenue,
    totalCost,
    totalVariableExpenses,
    totalFixedExpenses,
    totalExpenses,
    totalPayroll,
    operatingProfit,
    vatExemptRevenue: vatBreakdown.exemptRevenue,
    vatTaxableRevenue: vatBreakdown.taxableRevenue,
    ...tax,
  };
}

export function dashboardTotalsForRange(
  data: AppData,
  start: string,
  end: string,
  asOf: Date = new Date(),
): DashboardTotals {
  let totalRevenue = 0;
  let totalCost = 0;

  for (const a of data.adoptions) {
    if (a.saleDate && isInDateRange(a.saleDate, start, end)) {
      totalRevenue += a.saleAmount;
      totalCost += petTotalAcquisitionCostForRecord(a);
    }
  }
  for (const h of data.hotels) {
    if (isInDateRange(h.checkIn, start, end)) {
      totalRevenue += h.totalAmount;
    }
  }
  for (const s of data.surrenders) {
    if (isInDateRange(s.intakeDate, start, end)) {
      totalRevenue += s.managementFee;
      totalCost += s.extraCost;
    }
  }

  for (const t of data.transferSettlements ?? []) {
    if (isInDateRange(t.executedAt.slice(0, 10), start, end)) {
      totalRevenue += t.revenueAmount;
    }
  }

  const totalVariableExpenses = data.expenses
    .filter((e) => isInDateRange(e.expenseDate, start, end))
    .reduce((sum, e) => sum + e.amount, 0);

  let totalFixedExpenses = 0;
  eachMonthInRange(start, end, (y, m, overlapDays, daysInMo) => {
    totalFixedExpenses +=
      monthFixedExpensesTotal(data.fixedExpenses ?? [], y, m) *
      (overlapDays / daysInMo);
  });

  const totalExpenses = totalVariableExpenses + totalFixedExpenses;

  let totalPayroll = 0;
  for (const emp of data.employees) {
    if (!emp.isActive) continue;
    eachMonthInRange(start, end, (y, m, overlapDays, daysInMo) => {
      const frac = overlapDays / daysInMo;
      const incentive = calcTotalEmployeeIncentive(data, emp, y, m);
      const adj = adjustmentForMonth(data.adjustments, emp.username, y, m);
      const prorated = proratedBaseSalary(emp.baseSalary, y, m, asOf);
      totalPayroll += frac * (prorated + incentive + adj);
    });
  }

  const operatingProfit =
    totalRevenue - totalCost - totalExpenses - totalPayroll;

  const vatBreakdown = rangeVatBreakdown(data, start, end);
  const tax = estimateTaxes(data.settings, vatBreakdown, operatingProfit);

  return {
    totalRevenue,
    totalCost,
    totalVariableExpenses,
    totalFixedExpenses,
    totalExpenses,
    totalPayroll,
    operatingProfit,
    vatExemptRevenue: vatBreakdown.exemptRevenue,
    vatTaxableRevenue: vatBreakdown.taxableRevenue,
    ...tax,
  };
}

export function estimateTaxes(
  settings: TaxSettings,
  vatBreakdown: ReturnType<typeof monthVatBreakdown>,
  operatingProfit: number,
): {
  vatEstimate: number;
  taxEstimate: number;
  afterTaxProfit: number;
} {
  const vatEstimate = estimateVatPayable(settings, vatBreakdown);
  const corpRate = (settings.corporateTaxRate ?? 9) / 100;
  const taxEstimate = Math.max(
    0,
    Math.round(operatingProfit * corpRate),
  );
  const afterTaxProfit = operatingProfit - vatEstimate - taxEstimate;
  return { vatEstimate, taxEstimate, afterTaxProfit };
}

export function filterAdoptionsByMonth(
  records: AdoptionRecord[],
  year: number,
  month: number,
): AdoptionRecord[] {
  return records.filter(
    (r) =>
      (r.saleDate && isInMonth(r.saleDate, year, month)) ||
      (!r.saleDate && isInMonth(r.intakeDate, year, month)),
  );
}

export function filterHotelsByMonth(
  records: HotelRecord[],
  year: number,
  month: number,
): HotelRecord[] {
  return records.filter((r) => isInMonth(r.checkIn, year, month));
}

export function filterSurrendersByMonth(
  records: SurrenderRecord[],
  year: number,
  month: number,
): SurrenderRecord[] {
  return records.filter((r) => isInMonth(r.intakeDate, year, month));
}