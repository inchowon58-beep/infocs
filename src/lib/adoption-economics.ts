import type {
  AdoptionRecord,
  AppData,
  Employee,
  IncentivePolicySettings,
} from "./types";

import { petTotalAcquisitionCostForRecord } from "./pet-stock-cost";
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

function ratesFor(
  employee: Employee | undefined,
  policy: IncentivePolicySettings,
) {
  const cfg = employee?.incentiveConfig ?? {};
  return {
    adoption:
      cfg.adoptionIncentivePercent ?? policy.adoptionOnMarginPercent,
    product: cfg.productIncentivePercent ?? policy.productOnMarginPercent,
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
  const rates = ratesFor(employee, policy);

  const promoExtra =
    record.liveBroadcastSale && record.saleDate
      ? liveBroadcastExtraIncentivePercent(data, record.saleDate)
      : 0;

  const adoptionIncentive =
    (petMargin * (rates.adoption + promoExtra)) / 100;
  const productIncentive =
    (productMargin * (rates.product + promoExtra)) / 100;
  const safeMedicalIncentive =
    (safeAmount * (rates.safeMedical + promoExtra)) / 100;

  const baseIncentive =
    (petMargin * rates.adoption +
      productMargin * rates.product +
      safeAmount * rates.safeMedical) /
    100;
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
  safeMedicalOnAmountPercent: 10,
});