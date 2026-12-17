"use client";

import { useId, useMemo } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SalesPhone } from "@/lib/types";
import { formatCurrency } from "@/lib/format";

const LINE_COLORS = ["#6366f1", "#f59e0b", "#10b981", "#ec4899", "#0ea5e9"];

function compactKrw(v: number): string {
  if (v >= 100_000_000) return `${(v / 100_000_000).toFixed(1)}억`;
  if (v >= 10_000) return `${Math.round(v / 10_000)}만`;
  return v.toLocaleString("ko-KR");
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200/80 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur-sm">
      <p className="mb-1.5 font-semibold text-slate-800">{label}</p>
      <ul className="space-y-1">
        {payload.map((p) => (
          <li key={p.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: p.color }}
              />
              {p.name}
            </span>
            <span className="font-medium text-slate-900">
              {p.name.includes("매출")
                ? formatCurrency(p.value)
                : `${p.value}통`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CallsRevenueChart({
  title,
  dates,
  phones,
  points,
  accent = "#3b82f6",
  height = 300,
}: {
  title: string;
  dates: string[];
  phones: SalesPhone[];
  points: Array<{
    date: string;
    byPhone: Record<string, number>;
    totalCalls: number;
    revenue: number;
  }>;
  accent?: string;
  height?: number;
}) {
  const gradId = useId().replace(/:/g, "");

  const chartData = useMemo(() => {
    return points.map((p) => {
      const row: Record<string, string | number> = {
        date: p.date,
        dateLabel: p.date.slice(5).replace("-", "/"),
        revenue: p.revenue,
        totalCalls: p.totalCalls,
      };
      for (const ph of phones) {
        row[`call_${ph.id}`] = p.byPhone[ph.id] ?? 0;
      }
      return row;
    });
  }, [points, phones]);

  const tickStep = dates.length > 14 ? Math.ceil(dates.length / 10) : 1;

  if (dates.length === 0) {
    return (
      <p className="text-sm text-slate-500">표시할 기간 데이터가 없습니다.</p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/80 shadow-sm">
      <div
        className="border-b border-slate-100 px-4 py-3"
        style={{ borderLeftWidth: 4, borderLeftColor: accent }}
      >
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          막대 = 일매출 · 곡선 = 번호별 전화량
        </p>
      </div>
      <div className="px-2 pb-3 pt-2" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity={0.85} />
                <stop offset="100%" stopColor={accent} stopOpacity={0.25} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#e2e8f0"
              vertical={false}
            />
            <XAxis
              dataKey="dateLabel"
              tick={{ fill: "#64748b", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#e2e8f0" }}
              interval={tickStep - 1}
            />
            <YAxis
              yAxisId="calls"
              tick={{ fill: "#64748b", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              width={36}
              label={{
                value: "전화(통)",
                angle: -90,
                position: "insideLeft",
                fill: "#94a3b8",
                fontSize: 10,
                dx: 8,
              }}
            />
            <YAxis
              yAxisId="rev"
              orientation="right"
              tick={{ fill: "#64748b", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => compactKrw(Number(v))}
              width={44}
            />
            <Tooltip content={<ChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
            <Bar
              yAxisId="rev"
              dataKey="revenue"
              name="일매출"
              fill={`url(#${gradId})`}
              radius={[6, 6, 0, 0]}
              maxBarSize={28}
              opacity={0.95}
            />
            {phones.map((ph, i) => (
              <Line
                key={ph.id}
                yAxisId="calls"
                type="monotone"
                dataKey={`call_${ph.id}`}
                name={ph.label}
                stroke={LINE_COLORS[i % LINE_COLORS.length]}
                strokeWidth={2.5}
                dot={{ r: 3, strokeWidth: 0 }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}