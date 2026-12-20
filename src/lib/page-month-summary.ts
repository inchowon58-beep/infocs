import { calcAdoptionDealEconomics } from "@/lib/adoption-economics";
import { isInMonth } from "@/lib/calculations";
import { isSurrenderInCare } from "@/lib/surrender-status";
import type { AppData, Species } from "@/lib/types";

const todayIso = () => new Date().toISOString().slice(0, 10);

function adoptionPassesEmployeeFilter(
  sellerUsername: string | null,
  userRole: string | undefined,
  userName: string,
): boolean {
  if (userRole === "employee") return sellerUsername === userName;
  return true;
}

export function adoptionSpeciesMonthSummary(
  data: AppData,
  species: Species,
  year: number,
  month: number,
  userRole?: string,
  userName = "",
) {
  const sold = data.adoptions.filter(
    (a) =>
      a.species === species &&
      a.saleDate &&
      isInMonth(a.saleDate, year, month) &&
      adoptionPassesEmployeeFilter(a.sellerUsername, userRole, userName),
  );

  let totalSales = 0;
  let totalCost = 0;
  for (const a of sold) {
    const econ = calcAdoptionDealEconomics(a, data);
    totalSales += econ.totalSales;
    totalCost += econ.totalCost;
  }

  return {
    soldCount: sold.length,
    totalSales,
    totalCost,
    profit: totalSales - totalCost,
  };
}

export function surrenderMonthSummary(
  data: AppData,
  year: number,
  month: number,
  userRole?: string,
  userName = "",
) {
  const passes = (staffUsername: string | null) =>
    userRole !== "employee" || staffUsername === userName;

  const inCareCount = data.surrenders.filter(
    (s) => isSurrenderInCare(s.status) && passes(s.staffUsername),
  ).length;

  const monthRows = data.surrenders.filter(
    (s) =>
      isInMonth(s.intakeDate, year, month) && passes(s.staffUsername),
  );

  const monthRevenue = monthRows.reduce(
    (sum, s) => sum + (s.managementFee || 0),
    0,
  );

  return { inCareCount, monthRevenue, monthIntakeCount: monthRows.length };
}

export function hotelMonthSummary(
  data: AppData,
  year: number,
  month: number,
  userRole?: string,
  userName = "",
) {
  const passes = (staffUsername: string | null) =>
    userRole !== "employee" || staffUsername === userName;

  const today = todayIso();

  const currentlyStaying = data.hotels.filter(
    (h) =>
      passes(h.staffUsername) &&
      h.checkIn <= today &&
      h.checkOut > today,
  ).length;

  const monthStays = data.hotels.filter(
    (h) => isInMonth(h.checkIn, year, month) && passes(h.staffUsername),
  );

  const departedInMonth = data.hotels.filter(
    (h) =>
      passes(h.staffUsername) &&
      isInMonth(h.checkOut, year, month) &&
      h.checkOut <= today,
  ).length;

  const monthRevenue = monthStays.reduce(
    (sum, h) => sum + (h.totalAmount || 0),
    0,
  );

  return {
    currentlyStaying,
    departedInMonth,
    monthRevenue,
    monthStayCount: monthStays.length,
  };
}