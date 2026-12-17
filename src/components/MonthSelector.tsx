"use client";

import { CalendarDays } from "lucide-react";
import { Select } from "@/components/ui/Input";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export function MonthSelector({
  year,
  month,
  onChange,
}: {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
}) {
  const years = Array.from(
    { length: 5 },
    (_, i) => new Date().getFullYear() - 2 + i,
  );
  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white px-2 py-1 shadow-sm">
      <CalendarDays className="ml-1 h-4 w-4 text-slate-400" />
      <Select
        className="w-auto min-w-[5.5rem] border-0 bg-transparent py-1.5 shadow-none focus:ring-0"
        value={year}
        onChange={(e) => onChange(Number(e.target.value), month)}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}년
          </option>
        ))}
      </Select>
      <span className="text-slate-200">|</span>
      <Select
        className="w-auto min-w-[4.5rem] border-0 bg-transparent py-1.5 shadow-none focus:ring-0"
        value={month}
        onChange={(e) => onChange(year, Number(e.target.value))}
      >
        {MONTHS.map((m) => (
          <option key={m} value={m}>
            {m}월
          </option>
        ))}
      </Select>
    </div>
  );
}