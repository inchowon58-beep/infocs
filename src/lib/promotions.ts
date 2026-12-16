import { defaultPromotions } from "./default-promotions";
import type { AppData, PromotionRecord } from "./types";

export function isDateInPromotion(
  promo: PromotionRecord,
  dateStr: string | null | undefined,
): boolean {
  if (!promo.isActive || !dateStr) return false;
  const d = dateStr.slice(0, 10);
  return d >= promo.startDate.slice(0, 10) && d <= promo.endDate.slice(0, 10);
}

export function activePromotionsForDate(
  data: AppData,
  dateStr: string | null | undefined,
): PromotionRecord[] {
  const list = data.promotions?.length
    ? data.promotions
    : defaultPromotions();
  return list
  .filter((p) => isDateInPromotion(p, dateStr))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function activePromotionBanners(
  data: AppData,
  asOf: Date = new Date(),
): PromotionRecord[] {
  const today = asOf.toISOString().slice(0, 10);
  const list = data.promotions?.length
    ? data.promotions
    : defaultPromotions();
  return list
    .filter((p) => p.isActive && isDateInPromotion(p, today))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** 라이브방송 판매 건에 적용할 추가 인센 %p (활성 프로모션 중 최대값) */
export function liveBroadcastExtraIncentivePercent(
  data: AppData,
  saleDate: string | null | undefined,
): number {
  if (!saleDate) return 0;
  let extra = 0;
  for (const p of activePromotionsForDate(data, saleDate)) {
    if (p.kind === "live_broadcast" && p.extraIncentivePercent > extra) {
      extra = p.extraIncentivePercent;
    }
  }
  return extra;
}

export function employeeLiveBroadcastMonthlyBonus(
  data: AppData,
  username: string,
  year: number,
  month: number,
): number {
  return (data.liveBroadcastMonthlyBonuses ?? [])
    .filter(
      (b) =>
        b.employeeUsername === username &&
        b.year === year &&
        b.month === month,
    )
    .reduce((s, b) => s + b.amount, 0);
}

export function hasLiveBroadcastMonthlyBonus(
  data: AppData,
  username: string,
  year: number,
  month: number,
  promotionId: string,
): boolean {
  return (data.liveBroadcastMonthlyBonuses ?? []).some(
    (b) =>
      b.promotionId === promotionId &&
      b.employeeUsername === username &&
      b.year === year &&
      b.month === month,
  );
}