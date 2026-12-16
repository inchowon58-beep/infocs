import { calcAdoptionDealEconomics } from "./adoption-economics";
import {
  adjustmentForMonth,
  calcIncentiveExcludingAdoption,
  employeeMonthStats,
  isInMonth,
  proratedBaseSalary,
} from "./calculations";
import { employeeLiveBroadcastMonthlyBonus } from "./promotions";
import { resolveAdoptionSeller } from "./staff";
import type {
  AdoptionRecord,
  AppData,
  Employee,
  HotelRecord,
  SurrenderRecord,
} from "./types";
import type { AdoptionDealEconomics } from "./adoption-economics";

export interface AdoptionDealLine {
  record: AdoptionRecord;
  economics: AdoptionDealEconomics;
}

export interface EmployeePayrollDetail {
  year: number;
  month: number;
  baseSalaryMonthly: number;
  proratedBase: number;
  stats: ReturnType<typeof employeeMonthStats>;
  adoptions: AdoptionDealLine[];
  hotels: HotelRecord[];
  surrenders: SurrenderRecord[];
  incentiveAdoption: number;
  incentiveProduct: number;
  incentiveSafeMedical: number;
  incentiveDealTotal: number;
  incentiveOther: number;
  otherIncentiveDescription: string;
  incentiveTotal: number;
  promotionMonthlyBonus: number;
  manualAdjustment: number;
  totalGross: number;
}

function otherIncentiveDescription(employee: Employee): string {
  const cfg = employee.incentiveConfig;
  switch (employee.incentiveType) {
    case "margin_percent":
      return cfg.useRevenueForPercent
        ? `호텔·파양 등 매출 ${cfg.marginPercent ?? 0}%`
        : `호텔·파양 등 마진 ${cfg.marginPercent ?? 0}%`;
    case "per_sale":
      return "분양 건당 정액(건별 인센으로 분양 반영)";
    case "tiered_revenue":
      return "호텔·파양 등 매출 구간별 %";
    default:
      return "기타 인센티브";
  }
}

export function buildEmployeePayrollDetail(
  data: AppData,
  employee: Employee,
  year: number,
  month: number,
): EmployeePayrollDetail {
  const stats = employeeMonthStats(data, employee.username, year, month);
  const adoptions: AdoptionDealLine[] = [];
  let incentiveAdoption = 0;
  let incentiveProduct = 0;
  let incentiveSafeMedical = 0;

  for (const a of data.adoptions) {
    if (!a.saleDate || !isInMonth(a.saleDate, year, month)) continue;
    const seller = resolveAdoptionSeller(data, a);
    if (seller?.username !== employee.username) continue;
    const economics = calcAdoptionDealEconomics(a, data);
    adoptions.push({ record: a, economics });
    incentiveAdoption += economics.adoptionIncentive;
    incentiveProduct += economics.productIncentive;
    incentiveSafeMedical += economics.safeMedicalIncentive;
  }

  const hotels = data.hotels.filter(
    (h) =>
      h.staffUsername === employee.username &&
      isInMonth(h.checkIn, year, month),
  );
  const surrenders = data.surrenders.filter(
    (s) =>
      s.staffUsername === employee.username &&
      isInMonth(s.intakeDate, year, month),
  );

  const incentiveDealTotal =
    incentiveAdoption + incentiveProduct + incentiveSafeMedical;
  const incentiveOther = calcIncentiveExcludingAdoption(employee, stats);
  const promotionMonthlyBonus = employeeLiveBroadcastMonthlyBonus(
    data,
    employee.username,
    year,
    month,
  );
  const incentiveTotal =
    incentiveDealTotal + incentiveOther + promotionMonthlyBonus;
  const manualAdjustment = adjustmentForMonth(
    data.adjustments,
    employee.username,
    year,
    month,
  );
  const proratedBase = proratedBaseSalary(employee.baseSalary, year, month);
  const totalGross = proratedBase + incentiveTotal + manualAdjustment;

  return {
    year,
    month,
    baseSalaryMonthly: employee.baseSalary,
    proratedBase,
    stats,
    adoptions,
    hotels,
    surrenders,
    incentiveAdoption,
    incentiveProduct,
    incentiveSafeMedical,
    incentiveDealTotal,
    incentiveOther,
    otherIncentiveDescription: otherIncentiveDescription(employee),
    incentiveTotal,
    promotionMonthlyBonus,
    manualAdjustment,
    totalGross,
  };
}