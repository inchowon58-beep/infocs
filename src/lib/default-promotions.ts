import type { PromotionRecord } from "./types";

export const LIVE_BROADCAST_SALE_PROMO_ID = "promo-live-sale-2026-dec";
export const LIVE_BROADCAST_MONTHLY_PROMO_ID = "promo-live-monthly-2026-dec";
/** @deprecated 분리 이전 단일 프로모션 id */
export const LIVE_BROADCAST_PROMO_ID = LIVE_BROADCAST_SALE_PROMO_ID;

export function defaultPromotions(): PromotionRecord[] {
  return [
    {
      id: LIVE_BROADCAST_SALE_PROMO_ID,
      title: "라이브방송 추가 인센",
      bannerText: "12/31까지 라이브 판매 시 인센 +10%p",
      body: `12월 31일까지 분양 시 라이브방송을 통해 판매한 건에 한해, 기존 인센티브 비율에 추가로 10%p 인센티브를 지급합니다.

분양 관리에서 해당 건을 수정한 뒤 「라이브방송 판매」를 체크해 주세요. 분양일이 프로모션 기간 안이어야 적용됩니다.`,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      isActive: true,
      kind: "live_broadcast",
      extraIncentivePercent: 10,
      monthlyBonusAmount: 0,
      sortOrder: 0,
    },
    {
      id: LIVE_BROADCAST_MONTHLY_PROMO_ID,
      title: "월간 방송 유지 보너스",
      bannerText: "한 달 방송 유지 시 15만 원",
      body: `라이브방송을 한 달 유지할 경우 추가로 15만 원을 지급합니다.

조건: 빠지는 날 없이 근무일마다 라이브 방송 (1회 1시간 이상).

충족 여부 확인 후 관리자가 종합 대시보드 「프로모션 관리」에서 해당 월·직원을 체크하면 급여에 반영됩니다.`,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      isActive: true,
      kind: "live_broadcast",
      extraIncentivePercent: 0,
      monthlyBonusAmount: 150_000,
      sortOrder: 1,
    },
  ];
}

export function migratePromotionsIfNeeded(
  list: PromotionRecord[],
): PromotionRecord[] {
  if (list.some((p) => p.id === LIVE_BROADCAST_SALE_PROMO_ID)) {
    return list;
  }
  if (
    list.length === 1 &&
    (list[0].id === "promo-live-2026-dec" ||
      (list[0].monthlyBonusAmount > 0 && list[0].extraIncentivePercent > 0))
  ) {
    return defaultPromotions();
  }
  if (list.length === 0) {
    return defaultPromotions();
  }
  return list;
}