import { calcAdoptionDealEconomics } from "./adoption-economics";
import { monthFixedExpensesTotal } from "./fixed-expenses";
import { petTotalAcquisitionCostForRecord } from "./pet-stock-cost";
import { employeeLiveBroadcastMonthlyBonus } from "./promotions";
import { resolveAdoptionSeller } from "./staff";
import type {
  AdoptionRecord,
  AppData,
  Employee,
  HotelRecord,
  IncentiveType,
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

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function proratedBaseSalary(
  baseSalary: number,
  year: number,
  month: number,
  asOf: Date = new Date(),
): number {
  const totalDays = daysInMonth(year, month);
  let elapsed = totalDays;
  if (
    asOf.getFullYear() === year &&
    asOf.getMonth() + 1 === month
  ) {
    elapsed = asOf.getDate();
  } else if (
    asOf.getFullYear() < year ||
    (asOf.getFullYear() === year && asOf.getMonth() + 1 < month)
  ) {
    elapsed = 0;
  }
  return (baseSalary * elapsed) / totalDays;
}

export interface EmployeeMonthStats {
  adoptionCount: number;
  adoptionRevenue: number;
  adoptionMargin: number;
  hotelRevenue: number;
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
  let hotelRevenue = 0;
  let surrenderRevenue = 0;
  let surrenderNet = 0;

  for (const a of data.adoptions) {
    if (!a.saleDate || !isInMonth(a.saleDate, year, month)) continue;
    const seller = resolveAdoptionSeller(data, a);
    if (seller?.username !== username) continue;
    adoptionCount += 1;
    adoptionRevenue += a.saleAmount;
    adoptionMargin += a.saleAmount - petTotalAcquisitionCostForRecord(a);
  }

  for (const h of data.hotels) {
    if (h.staffUsername !== username) continue;
    if (!isInMonth(h.checkIn, year, month)) continue;
    hotelRevenue += h.totalAmount;
  }

  for (const s of data.surrenders) {
    if (s.staffUsername !== username) continue;
    if (!isInMonth(s.intakeDate, year, month)) continue;
    surrenderRevenue += s.managementFee;
    surrenderNet += calcSurrenderNet(s.managementFee, s.extraCost);
  }

  return {
    adoptionCount,
    adoptionRevenue,
    adoptionMargin,
    hotelRevenue,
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
    sum += calcAdoptionDealEconomics(a, data).totalIncentive;
  }
  return sum;
}

/** 분양 실적을 제외한 호텔·파양 등 기존 인센티브 방식 */
export function calcIncentiveExcludingAdoption(
  employee: Employee,
  stats: EmployeeMonthStats,
): number {
  const without: EmployeeMonthStats = {
    ...stats,
    adoptionCount: 0,
    adoptionRevenue: 0,
    adoptionMargin: 0,
    totalRevenue: stats.totalRevenue - stats.adoptionRevenue,
    totalMargin: stats.totalMargin - stats.adoptionMargin,
  };
  if (employee.incentiveType === "per_sale") return 0;
  return calcIncentive(employee, without);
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
  const promoMonth = employeeLiveBroadcastMonthlyBonus(
    data,
    employee.username,
    year,
    month,
  );
  return deal + calcIncentiveExcludingAdoption(employee, stats) + promoMonth;
}

export function calcIncentive(
  employee: Employee,
  stats: EmployeeMonthStats,
): number {
  const cfg = employee.incentiveConfig;
  switch (employee.incentiveType as IncentiveType) {
    case "margin_percent": {
      const base = cfg.useRevenueForPercent ? stats.totalRevenue : stats.totalMargin;
      return (base * (cfg.marginPercent ?? 0)) / 100;
    }
    case "per_sale":
      return stats.adoptionCount * (cfg.amountPerSale ?? 0);
    case "tiered_revenue": {
      const tiers = [...(cfg.tiers ?? [])].sort(
        (a, b) => b.minRevenue - a.minRevenue,
      );
      const rev = stats.totalRevenue;
      for (const t of tiers) {
        if (rev >= t.minRevenue) {
          return (rev * t.percent) / 100;
        }
      }
      return 0;
    }
    default:
      return 0;
  }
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
  const wages = recentMonthlyWages.filter((w) => w > 0);
  const avgMonthly =
    wages.length > 0
      ? wages.reduce((a, b) => a + b, 0) / wages.length
      : 0;
  const avgDailyWage = avgMonthly / 30;
  const estimatedSeverance =
    (avgDailyWage * 30 * tenureDays) / 365;
  const oneYearDate = new Date(hire);
  oneYearDate.setFullYear(oneYearDate.getFullYear() + 1);
  const oneYearReached = asOf >= oneYearDate;
  return {
    tenureDays,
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
    if (!emp.isActive || emp.role === "master") continue;
    const stats = employeeMonthStats(data, emp.username, year, month);
    const incentive = calcTotalEmployeeIncentive(data, emp, year, month);
    const adj = adjustmentForMonth(data.adjustments, emp.username, year, month);
    const prorated = proratedBaseSalary(emp.baseSalary, year, month, asOf);
    totalPayroll += prorated + incentive + adj;
  }

  const operatingProfit =
    totalRevenue - totalCost - totalExpenses - totalPayroll;

  const tax = estimateTaxes(
    data.settings,
    totalRevenue,
    totalCost,
    operatingProfit,
  );

  return {
    totalRevenue,
    totalCost,
    totalVariableExpenses,
    totalFixedExpenses,
    totalExpenses,
    totalPayroll,
    operatingProfit,
    ...tax,
  };
}

export function estimateTaxes(
  settings: TaxSettings,
  revenue: number,
  purchaseCost: number,
  taxableProfit: number,
): {
  vatEstimate: number;
  taxEstimate: number;
  afterTaxProfit: number;
} {
  const vatRate = settings.vatRate / 100;
  const outputVat = revenue * (vatRate / (1 + vatRate));
  const inputVat = settings.purchaseVatDeductible
    ? purchaseCost * (vatRate / (1 + vatRate))
    : 0;
  const vatEstimate = Math.max(0, outputVat - inputVat);
  const taxEstimate = Math.max(0, taxableProfit * (settings.corporateTaxRate / 100));
  const afterTaxProfit = taxableProfit - vatEstimate - taxEstimate;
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