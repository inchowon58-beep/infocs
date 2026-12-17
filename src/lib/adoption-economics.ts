import type {
  AdoptionRecord,
  AppData,
  Employee,
  IncentivePolicySettings,
} from "./types";

import { petTotalAcquisitionCostForRecord } from "./pet-stock-cost";
import {
  calcIncentiveByRule,
  getCategoryRule,
} from "./incentive-rules";
import { liveBroadcastExtraIncentivePercent } from "./promotions";
import { resolveAdoptionSeller } from "./staff";

export interface AdoptionDealEconomics {
  totalSales: number;
  totalCost: number;
  petMargin: number;
  productMargin: number;
  safeMedicalMargin: number;
  adoptionIncentive: number;
  productIncentive: number;
  productIncentiveOnMargin: number;
  productIncentiveOnRevenue: number;
  safeMedicalIncentive: number;
  /** 프로모션 추가 %p로 인한 인센 증가분 */
  promotionExtraIncentive: number;
  totalIncentive: number;
  aftercareRefundAmount: number;
  /** 총판매 − 총원가 − 인센티브 − 환불 */
  netMargin: number;
  netMarginRate: number;
}

export function adoptionDealTotalSales(record: AdoptionRecord): number {
  return (
    (record.saleAmount || 0) +
    (record.productSalesAmount || 0) +
    (record.safeMedicalAmount || 0)
  );
}

export function getDealIncentiveRates(
  employee: Employee | undefined,
  policy: IncentivePolicySettings,
) {
  const cfg = employee?.incentiveConfig ?? {};
  return {
    adoption:
      cfg.adoptionIncentivePercent ?? policy.adoptionOnMarginPercent,
    productMargin:
      cfg.productIncentivePercent ?? policy.productOnMarginPercent,
    productRevenue:
      cfg.productIncentiveOnRevenuePercent ?? policy.productOnRevenuePercent,
    safeMedical:
      cfg.safeMedicalIncentivePercent ?? policy.safeMedicalOnAmountPercent,
  };
}

export function calcAdoptionDealEconomics(
  record: AdoptionRecord,
  data: AppData,
): AdoptionDealEconomics {
  const petSale = record.saleAmount || 0;
  const petCost = petTotalAcquisitionCostForRecord(record);
  const petMargin = petSale - petCost;
  const productSales = record.productSalesAmount || 0;
  const productCost = record.productCost || 0;
  const productMargin = productSales - productCost;
  const safeAmount = record.safeMedicalAmount || 0;
  const safeMedicalMargin = safeAmount;

  const totalSales = petSale + productSales + safeAmount;
  const totalCost = petCost + productCost;

  const employee = resolveAdoptionSeller(data, record);
  const policy = data.settings.incentivePolicy;

  const promoExtra =
    record.liveBroadcastSale && record.saleDate
      ? liveBroadcastExtraIncentivePercent(data, record.saleDate)
      : 0;

  const adoptionRule = employee
    ? getCategoryRule(employee, policy, "adoption")
    : { mode: "margin_percent" as const, value: policy.adoptionOnMarginPercent };
  const productRule = employee
    ? getCategoryRule(employee, policy, "product")
    : { mode: "margin_percent" as const, value: policy.productOnMarginPercent };
  const safeRule = employee
    ? getCategoryRule(employee, policy, "safeMedical")
    : {
        mode: "revenue_percent" as const,
        value: policy.safeMedicalOnAmountPercent,
      };

  const adoptionIncentive = calcIncentiveByRule(
    adoptionRule,
    { margin: petMargin, revenue: petSale, unitCount: 1 },
    promoExtra,
  );

  const productHas = productSales > 0 ? 1 : 0;
  const productBases = {
    margin: productMargin,
    revenue: productSales,
    unitCount: productHas,
  };
  const productIncentive = calcIncentiveByRule(
    productRule,
    productBases,
    promoExtra,
  );
  const productIncentiveOnMargin =
    productRule.mode === "margin_percent"
      ? calcIncentiveByRule(productRule, productBases, promoExtra)
      : 0;
  const productIncentiveOnRevenue =
    productRule.mode === "revenue_percent"
      ? calcIncentiveByRule(productRule, productBases, promoExtra)
      : 0;

  const safeMedicalIncentive = calcIncentiveByRule(
    safeRule,
    {
      margin: safeAmount,
      revenue: safeAmount,
      unitCount: safeAmount > 0 ? 1 : 0,
    },
    promoExtra,
  );

  const baseIncentive =
    calcIncentiveByRule(adoptionRule, {
      margin: petMargin,
      revenue: petSale,
      unitCount: 1,
    }) +
    calcIncentiveByRule(
      productRule,
      {
        margin: productMargin,
        revenue: productSales,
        unitCount: productHas,
      },
    ) +
    calcIncentiveByRule(safeRule, {
      margin: safeAmount,
      revenue: safeAmount,
      unitCount: safeAmount > 0 ? 1 : 0,
    });

  const totalIncentive =
    adoptionIncentive + productIncentive + safeMedicalIncentive;
  const promotionExtraIncentive = totalIncentive - baseIncentive;

  const refundDeduction =
    record.aftercareRefund && record.aftercareRefundAmount > 0
      ? record.aftercareRefundAmount
      : 0;

  const netMargin = totalSales - totalCost - totalIncentive - refundDeduction;
  const netMarginRate =
    totalSales > 0 ? (netMargin / totalSales) * 100 : 0;

  return {
    totalSales,
    totalCost,
    petMargin,
    productMargin,
    safeMedicalMargin,
    adoptionIncentive,
    productIncentive,
    productIncentiveOnMargin,
    productIncentiveOnRevenue,
    safeMedicalIncentive,
    promotionExtraIncentive,
    totalIncentive,
    aftercareRefundAmount: refundDeduction,
    netMargin,
    netMarginRate,
  };
}

export const defaultIncentivePolicy = (): IncentivePolicySettings => ({
  adoptionOnMarginPercent: 5,
  productOnMarginPercent: 10,
  productOnRevenuePercent: 0,
  safeMedicalOnAmountPercent: 10,
});