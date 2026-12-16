import type { AdoptionRecord } from "./types";

/** 경매장(전화) 연동 수수료 */
export const AUCTION_PHONE_FEE_RATE = 0.055;
/** 마리당 박스 비용 */
export const PET_BOX_COST = 1000;

export function petAuctionFee(costAmount: number): number {
  return Math.round((costAmount || 0) * AUCTION_PHONE_FEE_RATE);
}

export function petAcquisitionExtras(costAmount: number): {
  auctionFee: number;
  boxCost: number;
} {
  return {
    auctionFee: petAuctionFee(costAmount),
    boxCost: PET_BOX_COST,
  };
}

/** 입고금액 + 경매 수수료 + 박스 */
export function petTotalAcquisitionCost(costAmount: number): number {
  const { auctionFee, boxCost } = petAcquisitionExtras(costAmount);
  return (costAmount || 0) + auctionFee + boxCost;
}

export function petTotalAcquisitionCostForRecord(record: AdoptionRecord): number {
  return petTotalAcquisitionCost(record.costAmount);
}