import { adoptionDealTotalSales } from "@/lib/adoption-economics";
import type {
  AppData,
  PhoneCallDailyEntry,
  PhoneInquiryCategory,
  SalesPhone,
} from "@/lib/types";

export const PHONE_CATEGORY_LABELS: Record<PhoneInquiryCategory, string> = {
  sales: "분양",
  surrender: "파양",
  rescue_adoption: "입양",
};

export function phonesForUser(
  phones: SalesPhone[],
  username: string,
  opts?: { includeAllForLeader?: boolean },
): SalesPhone[] {
  const active = phones.filter((p) => p.isActive);
  if (opts?.includeAllForLeader) return active;
  return active.filter((p) => p.ownerUsername === username);
}

export function canRegisterPhoneCalls(
  userRole: string | undefined,
  phones: SalesPhone[],
  username: string,
): boolean {
  if (userRole === "master" || userRole === "manager") return true;
  return phonesForUser(phones, username).length > 0;
}

function dayRevenueSales(data: AppData, date: string): number {
  let sum = 0;
  for (const a of data.adoptions) {
    if (a.saleDate?.slice(0, 10) !== date) continue;
    sum += adoptionDealTotalSales(a);
  }
  return sum;
}

function dayRevenueSurrender(data: AppData, date: string): number {
  let sum = 0;
  for (const s of data.surrenders) {
    if (s.intakeDate.slice(0, 10) !== date) continue;
    sum += s.managementFee ?? 0;
  }
  return sum;
}

/** 파양 출신·입양 연계 분양 매출 (source에 파양/보호 등 표시) */
function dayRevenueRescueAdoption(data: AppData, date: string): number {
  let sum = 0;
  for (const a of data.adoptions) {
    if (a.saleDate?.slice(0, 10) !== date) continue;
    const src = `${a.source ?? ""}${a.notes ?? ""}`;
    if (/파양|보호|입양/i.test(src)) {
      sum += adoptionDealTotalSales(a);
    }
  }
  return sum;
}

export function dayRevenueForCategory(
  data: AppData,
  category: PhoneInquiryCategory,
  date: string,
): number {
  switch (category) {
    case "sales":
      return dayRevenueSales(data, date);
    case "surrender":
      return dayRevenueSurrender(data, date);
    case "rescue_adoption":
      return dayRevenueRescueAdoption(data, date);
  }
}

export function listDatesInclusive(start: string, end: string): string[] {
  const out: string[] = [];
  const cur = new Date(`${start}T12:00:00`);
  const last = new Date(`${end}T12:00:00`);
  while (cur <= last) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

export function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

export type DateRangePreset =
  | "last7"
  | "last30"
  | "this_month"
  | "last_month"
  | "last90"
  | "last365";

export function resolveDateRange(
  preset: DateRangePreset,
  today = new Date(),
): { start: string; end: string; label: string } {
  const end = addDays(today.toISOString().slice(0, 10), -1);
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (preset) {
    case "last7":
      return { start: addDays(end, -6), end, label: "최근 7일" };
    case "last30":
      return { start: addDays(end, -29), end, label: "최근 30일" };
    case "this_month": {
      const start = `${y}-${String(m + 1).padStart(2, "0")}-01`;
      return { start, end, label: "이번 달" };
    }
    case "last_month": {
      const prev = new Date(y, m - 1, 1);
      const lastDay = new Date(y, m, 0);
      const start = prev.toISOString().slice(0, 10);
      const endLm = lastDay.toISOString().slice(0, 10);
      return { start, end: endLm > end ? end : endLm, label: "지난 달" };
    }
    case "last90":
      return { start: addDays(end, -89), end, label: "최근 3개월" };
    case "last365":
      return { start: addDays(end, -364), end, label: "최근 1년" };
  }
}

export interface PhoneSeriesPoint {
  date: string;
  byPhone: Record<string, number>;
  totalCalls: number;
  revenue: number;
}

export function buildCategorySeries(
  data: AppData,
  category: PhoneInquiryCategory,
  start: string,
  end: string,
): {
  dates: string[];
  phones: SalesPhone[];
  points: PhoneSeriesPoint[];
} {
  const dates = listDatesInclusive(start, end);
  const phones = data.salesPhones.filter((p) => p.isActive);
  const points: PhoneSeriesPoint[] = dates.map((date) => {
    const byPhone: Record<string, number> = {};
    let totalCalls = 0;
    for (const p of phones) {
      const entry = data.phoneCallLogs.find(
        (e) =>
          e.date === date && e.phoneId === p.id && e.category === category,
      );
      const n = entry?.callCount ?? 0;
      byPhone[p.id] = n;
      totalCalls += n;
    }
    return {
      date,
      byPhone,
      totalCalls,
      revenue: dayRevenueForCategory(data, category, date),
    };
  });
  return { dates, phones, points };
}

export function upsertPhoneCallEntries(
  logs: PhoneCallDailyEntry[],
  entries: PhoneCallDailyEntry[],
): PhoneCallDailyEntry[] {
  const next = [...logs];
  for (const e of entries) {
    const idx = next.findIndex(
      (x) =>
        x.date === e.date &&
        x.phoneId === e.phoneId &&
        x.category === e.category,
    );
    if (idx >= 0) next[idx] = e;
    else next.push(e);
  }
  return next;
}