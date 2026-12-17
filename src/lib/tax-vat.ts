import { isInDateRange, isInMonth } from "./calculations";
import { petTotalAcquisitionCostForRecord } from "./pet-stock-cost";
import type { AppData, TaxSettings } from "./types";

export interface MonthVatBreakdown {
  /** 면세 분양 매출 (개체 분양가) */
  exemptRevenue: number;
  /** 부가세 과세 매출 */
  taxableRevenue: number;
  /** 면세 매출 대응 매입원가 */
  exemptPurchaseCost: number;
  /** 과세 매출 대응 매입원가 */
  taxablePurchaseCost: number;
}

export function defaultVatScope(): Pick<
  TaxSettings,
  | "adoptionPetSaleVatExempt"
  | "productSalesVatTaxable"
  | "safeMedicalVatTaxable"
  | "surrenderVatTaxable"
  | "hotelVatTaxable"
> {
  return {
    adoptionPetSaleVatExempt: true,
    productSalesVatTaxable: true,
    safeMedicalVatTaxable: true,
    surrenderVatTaxable: true,
    hotelVatTaxable: false,
  };
}

export function normalizeVatScope(
  settings: Partial<TaxSettings> | undefined,
): Pick<
  TaxSettings,
  | "adoptionPetSaleVatExempt"
  | "productSalesVatTaxable"
  | "safeMedicalVatTaxable"
  | "surrenderVatTaxable"
  | "hotelVatTaxable"
> {
  const d = defaultVatScope();
  return {
    adoptionPetSaleVatExempt:
      settings?.adoptionPetSaleVatExempt ?? d.adoptionPetSaleVatExempt,
    productSalesVatTaxable:
      settings?.productSalesVatTaxable ?? d.productSalesVatTaxable,
    safeMedicalVatTaxable:
      settings?.safeMedicalVatTaxable ?? d.safeMedicalVatTaxable,
    surrenderVatTaxable:
      settings?.surrenderVatTaxable ?? d.surrenderVatTaxable,
    hotelVatTaxable: settings?.hotelVatTaxable ?? d.hotelVatTaxable,
  };
}

export function monthVatBreakdown(
  data: AppData,
  year: number,
  month: number,
): MonthVatBreakdown {
  const scope = normalizeVatScope(data.settings);
  let exemptRevenue = 0;
  let taxableRevenue = 0;
  let exemptPurchaseCost = 0;
  let taxablePurchaseCost = 0;

  for (const a of data.adoptions) {
    if (!a.saleDate || !isInMonth(a.saleDate, year, month)) continue;
    const petSale = a.saleAmount || 0;
    const petCost = petTotalAcquisitionCostForRecord(a);
    const productSales = a.productSalesAmount || 0;
    const productCost = a.productCost || 0;
    const safeAmount = a.safeMedicalAmount || 0;
    const safeCost = a.safeMedicalCost || 0;

    if (scope.adoptionPetSaleVatExempt) {
      exemptRevenue += petSale;
      exemptPurchaseCost += petCost;
    } else {
      taxableRevenue += petSale;
      taxablePurchaseCost += petCost;
    }

    if (scope.productSalesVatTaxable) {
      taxableRevenue += productSales;
      taxablePurchaseCost += productCost;
    } else {
      exemptRevenue += productSales;
      exemptPurchaseCost += productCost;
    }

    if (scope.safeMedicalVatTaxable) {
      taxableRevenue += safeAmount;
      taxablePurchaseCost += safeCost;
    } else {
      exemptRevenue += safeAmount;
      exemptPurchaseCost += safeCost;
    }
  }

  for (const h of data.hotels) {
    if (!isInMonth(h.checkIn, year, month)) continue;
    const amt = h.totalAmount || 0;
    if (scope.hotelVatTaxable) {
      taxableRevenue += amt;
    } else {
      exemptRevenue += amt;
    }
  }

  for (const s of data.surrenders) {
    if (!isInMonth(s.intakeDate, year, month)) continue;
    const fee = s.managementFee || 0;
    const extra = s.extraCost || 0;
    if (scope.surrenderVatTaxable) {
      taxableRevenue += fee;
      taxablePurchaseCost += extra;
    } else {
      exemptRevenue += fee;
      exemptPurchaseCost += extra;
    }
  }

  return {
    exemptRevenue,
    taxableRevenue,
    exemptPurchaseCost,
    taxablePurchaseCost,
  };
}

function accumulateVatForAdoption(
  scope: ReturnType<typeof normalizeVatScope>,
  a: import("./types").AdoptionRecord,
  exempt: { revenue: number; cost: number },
  taxable: { revenue: number; cost: number },
) {
  const petSale = a.saleAmount || 0;
  const petCost = petTotalAcquisitionCostForRecord(a);
  const productSales = a.productSalesAmount || 0;
  const productCost = a.productCost || 0;
  const safeAmount = a.safeMedicalAmount || 0;
  const safeCost = a.safeMedicalCost || 0;

  if (scope.adoptionPetSaleVatExempt) {
    exempt.revenue += petSale;
    exempt.cost += petCost;
  } else {
    taxable.revenue += petSale;
    taxable.cost += petCost;
  }

  if (scope.productSalesVatTaxable) {
    taxable.revenue += productSales;
    taxable.cost += productCost;
  } else {
    exempt.revenue += productSales;
    exempt.cost += productCost;
  }

  if (scope.safeMedicalVatTaxable) {
    taxable.revenue += safeAmount;
    taxable.cost += safeCost;
  } else {
    exempt.revenue += safeAmount;
    exempt.cost += safeCost;
  }
}

export function rangeVatBreakdown(
  data: AppData,
  start: string,
  end: string,
): MonthVatBreakdown {
  const scope = normalizeVatScope(data.settings);
  const exempt = { revenue: 0, cost: 0 };
  const taxable = { revenue: 0, cost: 0 };

  for (const a of data.adoptions) {
    if (!a.saleDate || !isInDateRange(a.saleDate, start, end)) continue;
    accumulateVatForAdoption(scope, a, exempt, taxable);
  }

  for (const h of data.hotels) {
    if (!isInDateRange(h.checkIn, start, end)) continue;
    const amt = h.totalAmount || 0;
    if (scope.hotelVatTaxable) taxable.revenue += amt;
    else exempt.revenue += amt;
  }

  for (const s of data.surrenders) {
    if (!isInDateRange(s.intakeDate, start, end)) continue;
    const fee = s.managementFee || 0;
    const extra = s.extraCost || 0;
    if (scope.surrenderVatTaxable) {
      taxable.revenue += fee;
      taxable.cost += extra;
    } else {
      exempt.revenue += fee;
      exempt.cost += extra;
    }
  }

  return {
    exemptRevenue: exempt.revenue,
    taxableRevenue: taxable.revenue,
    exemptPurchaseCost: exempt.cost,
    taxablePurchaseCost: taxable.cost,
  };
}

export function estimateVatPayable(
  settings: TaxSettings,
  breakdown: MonthVatBreakdown,
): number {
  const vatRate = (settings.vatRate ?? 10) / 100;
  if (vatRate <= 0 || breakdown.taxableRevenue <= 0) return 0;

  const outputVat =
    breakdown.taxableRevenue * (vatRate / (1 + vatRate));
  const inputVat = settings.purchaseVatDeductible
    ? breakdown.taxablePurchaseCost * (vatRate / (1 + vatRate))
    : 0;
  return Math.max(0, Math.round(outputVat - inputVat));
}