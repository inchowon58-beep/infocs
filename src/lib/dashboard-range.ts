import { daysInMonth } from "@/lib/calculations";
import { resolveDateRange } from "@/lib/phone-calls";

export type DashboardKpiPreset = "last7" | "last30" | "this_month";

export const DASHBOARD_KPI_PRESETS: {
  id: DashboardKpiPreset;
  label: string;
}[] = [
  { id: "last7", label: "최근 7일" },
  { id: "last30", label: "최근 30일" },
  { id: "this_month", label: "이번 달" },
];

export function resolveDashboardKpiRange(
  preset: DashboardKpiPreset,
  year: number,
  month: number,
  today = new Date(),
): { start: string; end: string; label: string } {
  if (preset === "this_month") {
    const dim = daysInMonth(year, month);
    const start = `${year}-${String(month).padStart(2, "0")}-01`;
    let end = `${year}-${String(month).padStart(2, "0")}-${String(dim).padStart(2, "0")}`;
    const todayIso = today.toISOString().slice(0, 10);
    const isCurrentMonth =
      today.getFullYear() === year && today.getMonth() + 1 === month;
    if (isCurrentMonth && end > todayIso) {
      end = todayIso;
    }
    return { start, end, label: `${year}년 ${month}월` };
  }
  const rolling = resolveDateRange(preset, today);
  return rolling;
}