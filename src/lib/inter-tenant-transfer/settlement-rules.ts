import {
  petTotalAcquisitionCost,
  petTotalAcquisitionCostForRecord,
} from "@/lib/pet-stock-cost";
import type { AdoptionRecord, InterTenantTransferKind } from "@/lib/types";

/** 받는 업체 이관 매출 — 재고: 0, 파양: 보내는 금액의 반대 부호 */
export function receiverRevenueFromSender(
  kind: InterTenantTransferKind,
  senderRevenue: number,
): number {
  if (kind === "surrender") return -senderRevenue;
  return 0;
}

/** 받는 업체 목표 매입 총원가 = 이관 전 총원가 + 보내는 업체 이관 정산액 */
export function receiverTotalAcquisitionTarget(
  originalTotalCost: number,
  senderRevenue: number,
): number {
  return Math.max(0, originalTotalCost + senderRevenue);
}

/** 목표 총원가에 맞는 입고금액(costAmount) 역산 */
export function costAmountFromTotalAcquisition(totalTarget: number): number {
  if (totalTarget <= 0) return 0;
  let lo = 0;
  let hi = Math.max(Math.round(totalTarget), 1);
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (petTotalAcquisitionCost(mid) <= totalTarget) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function receiverCostAmountForAdoptionTransfer(
  originalTotalCost: number,
  senderRevenue: number,
): number {
  const target = receiverTotalAcquisitionTarget(
    originalTotalCost,
    senderRevenue,
  );
  return costAmountFromTotalAcquisition(target);
}

export function originalTotalCostForAdoption(source: AdoptionRecord): number {
  return petTotalAcquisitionCostForRecord(source);
}

export function previewReceiverTotalCost(
  kind: InterTenantTransferKind,
  originalTotalCost: number | null,
  senderRevenue: number,
): number | null {
  if (kind !== "adoption" || originalTotalCost == null) return null;
  return receiverTotalAcquisitionTarget(originalTotalCost, senderRevenue);
}