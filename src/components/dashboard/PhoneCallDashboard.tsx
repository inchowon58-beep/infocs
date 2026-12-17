"use client";

import { useMemo, useState } from "react";
import { CallsRevenueChart } from "@/components/charts/CallsRevenueChart";
import { useAppData } from "@/hooks/useAppData";
import {
  PHONE_CATEGORY_LABELS,
  buildCategorySeries,
  resolveDateRange,
  type DateRangePreset,
} from "@/lib/phone-calls";
import { formatCurrency } from "@/lib/format";
import type { PhoneInquiryCategory } from "@/lib/types";
import { clsx } from "clsx";
import { Phone, TrendingUp, Wallet } from "lucide-react";

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: "last7", label: "최근 7일" },
  { id: "last30", label: "최근 30일" },
  { id: "this_month", label: "이번 달" },
  { id: "last_month", label: "지난 달" },
  { id: "last90", label: "3개월" },
  { id: "last365", label: "1년" },
];

const CHART_CATEGORIES: PhoneInquiryCategory[] = [
  "sales",
  "surrender",
  "rescue_adoption",
];

const THEME: Record<
  PhoneInquiryCategory,
  { accent: string; chip: string; ring: string }
> = {
  sales: {
    accent: "#2563eb",
    chip: "bg-blue-50 text-blue-900 border-blue-100",
    ring: "ring-blue-500/20",
  },
  surrender: {
    accent: "#d97706",
    chip: "bg-amber-50 text-amber-900 border-amber-100",
    ring: "ring-amber-500/20",
  },
  rescue_adoption: {
    accent: "#059669",
    chip: "bg-emerald-50 text-emerald-900 border-emerald-100",
    ring: "ring-emerald-500/20",
  },
};

export function PhoneCallDashboard() {
  const { data } = useAppData();
  const [preset, setPreset] = useState<DateRangePreset>("last30");

  const range = useMemo(() => resolveDateRange(preset), [preset]);

  const seriesByCat = useMemo(() => {
    if (!data) return null;
    const out = {} as Record<
      PhoneInquiryCategory,
      ReturnType<typeof buildCategorySeries>
    >;
    for (const c of CHART_CATEGORIES) {
      out[c] = buildCategorySeries(data, c, range.start, range.end);
    }
    return out;
  }, [data, range]);

  if (!data || !seriesByCat) return null;

  const totals = CHART_CATEGORIES.map((c) => {
    const s = seriesByCat[c];
    const calls = s.points.reduce((n, p) => n + p.totalCalls, 0);
    const revenue = s.points.reduce((n, p) => n + p.revenue, 0);
    const days = Math.max(s.points.length, 1);
    return { c, calls, revenue, avgCalls: calls / days };
  });

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-5 py-4 text-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              전화량 · 매출 추이
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {range.label} · {range.start} ~ {range.end}
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-lg bg-white/10 p-1 backdrop-blur-sm">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={clsx(
                  "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  preset === p.id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-200 hover:bg-white/15",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-5 p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {totals.map(({ c, calls, revenue, avgCalls }) => {
            const t = THEME[c];
            return (
              <div
                key={c}
                className={clsx(
                  "rounded-xl border p-4 shadow-sm ring-1",
                  t.chip,
                  t.ring,
                )}
              >
                <p className="text-sm font-semibold">
                  {PHONE_CATEGORY_LABELS[c]}
                </p>
                <div className="mt-3 grid gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 opacity-70" />
                    <span>
                      전화{" "}
                      <strong className="font-semibold">
                        {calls.toLocaleString()}
                      </strong>
                      통
                    </span>
                    <span className="ml-auto text-xs opacity-75">
                      일평균 {avgCalls.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Wallet className="h-4 w-4 opacity-70" />
                    <span>
                      매출{" "}
                      <strong className="font-semibold">
                        {formatCurrency(revenue)}
                      </strong>
                    </span>
                  </div>
                  {calls > 0 && revenue > 0 ? (
                    <div className="flex items-center gap-2 text-xs opacity-80">
                      <TrendingUp className="h-3.5 w-3.5" />
                      통화 1건당 매출 약{" "}
                      {formatCurrency(Math.round(revenue / calls))}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid gap-5">
          {CHART_CATEGORIES.map((c) => {
            const s = seriesByCat[c];
            return (
              <CallsRevenueChart
                key={c}
                title={PHONE_CATEGORY_LABELS[c]}
                dates={s.dates}
                phones={s.phones}
                points={s.points}
                accent={THEME[c].accent}
                height={320}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}