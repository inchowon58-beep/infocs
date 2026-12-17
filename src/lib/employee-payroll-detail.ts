import { calcAdoptionDealEconomics } from "./adoption-economics";
import {
  adjustmentForMonth,
  calcTotalEmployeeIncentive,
  employeeMonthStats,
  isInMonth,
  proratedBaseSalary,
} from "./calculations";
import {
  asMoney,
  calcHotelIncentive,
  calcSurrenderIncentive,
  roundMoney,
} from "./employee-incentive-labels";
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
  incentiveHotel: number;
  incentiveSurrender: number;
  incentiveOther: number;
  otherIncentiveDescription: string;
  incentiveTotal: number;
  promotionMonthlyBonus: number;
  manualAdjustment: number;
  totalGross: number;
}

function otherIncentiveDescription(): string {
  return "카테고리별 인센티브 설정 적용";
}

export function buildEmployeePayrollDetail(
  data: AppData,
  employee: Employee,
  year: number,
  month: number,
): EmployeePayrollDetail {
  const stats = employeeMonthStats(data, employee.username, year, month);
  const adoptions: AdoptionDealLine[] = [];

  for (const a of data.adoptions) {
    if (!a.saleDate || !isInMonth(a.saleDate, year, month)) continue;
    const seller = resolveAdoptionSeller(data, a);
    if (seller?.username !== employee.username) continue;
    const economics = calcAdoptionDealEconomics(a, data);
    adoptions.push({ record: a, economics });
  }

  let incentiveAdoption = 0;
  let incentiveProduct = 0;
  let incentiveSafeMedical = 0;
  for (const { economics } of adoptions) {
    incentiveAdoption += asMoney(economics.adoptionIncentive);
    incentiveProduct += asMoney(economics.productIncentive);
    incentiveSafeMedical += asMoney(economics.safeMedicalIncentive);
  }
  incentiveAdoption = roundMoney(incentiveAdoption);
  incentiveProduct = roundMoney(incentiveProduct);
  incentiveSafeMedical = roundMoney(incentiveSafeMedical);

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

  const incentiveDealTotal = roundMoney(
    incentiveAdoption + incentiveProduct + incentiveSafeMedical,
  );
  const incentiveHotel = roundMoney(
    calcHotelIncentive(employee, data, stats),
  );
  const incentiveSurrender = roundMoney(
    calcSurrenderIncentive(employee, data, stats),
  );
  const incentiveOther = 0;
  const promotionMonthlyBonus = roundMoney(
    employeeLiveBroadcastMonthlyBonus(
      data,
      employee.username,
      year,
      month,
    ),
  );
  const incentiveTotal = roundMoney(
    calcTotalEmployeeIncentive(data, employee, year, month),
  );
  const manualAdjustment = adjustmentForMonth(
    data.adjustments,
    employee.username,
    year,
    month,
  );
  const proratedBase = proratedBaseSalary(employee.baseSalary, year, month);
  const totalGross = roundMoney(
    roundMoney(proratedBase) + incentiveTotal + roundMoney(manualAdjustment),
  );

  return {
    year,
    month,
    baseSalaryMonthly: roundMoney(employee.baseSalary),
    proratedBase: roundMoney(proratedBase),
    stats,
    adoptions,
    hotels,
    surrenders,
    incentiveAdoption,
    incentiveProduct,
    incentiveSafeMedical,
    incentiveDealTotal,
    incentiveHotel,
    incentiveSurrender,
    incentiveOther,
    otherIncentiveDescription: otherIncentiveDescription(),
    incentiveTotal,
    promotionMonthlyBonus,
    manualAdjustment: roundMoney(manualAdjustment),
    totalGross,
  };
}