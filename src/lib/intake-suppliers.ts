import type {
  AdoptionRecord,
  IntakeSupplier,
  WeekdayKey,
  AdoptionSaleType,
} from "@/lib/types";

export const WEEKDAYS: { key: WeekdayKey; label: string }[] = [
  { key: "mon", label: "월" },
  { key: "tue", label: "화" },
  { key: "wed", label: "수" },
  { key: "thu", label: "목" },
  { key: "fri", label: "금" },
  { key: "sat", label: "토" },
  { key: "sun", label: "일" },
];

export function formatAuctionDays(days: WeekdayKey[] | undefined): string {
  if (!days?.length) return "—";
  const labels = WEEKDAYS.filter((d) => days.includes(d.key)).map(
    (d) => d.label,
  );
  return labels.join("·");
}

export function adoptionSaleTypeLabel(
  value: AdoptionSaleType | null | undefined,
): string {
  if (value === "delivery") return "배송";
  if (value === "visit") return "방문";
  return "—";
}

export function applyIntakeSupplier(
  record: AdoptionRecord,
  supplierId: string | null,
  suppliers: IntakeSupplier[],
): AdoptionRecord {
  if (!supplierId) {
    return { ...record, supplierId: null };
  }
  const hit = suppliers.find((s) => s.id === supplierId);
  if (!hit) {
    return { ...record, supplierId };
  }
  return {
    ...record,
    supplierId,
    source: hit.name,
    sourcePhone: hit.phone,
    sourceAddress: hit.address,
  };
}