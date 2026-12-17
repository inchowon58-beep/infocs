"use client";

import { Minus, Plus } from "lucide-react";
import { clsx } from "clsx";

export function StepperInput({
  value,
  onChange,
  min = 0,
  label,
  className,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  label?: string;
  className?: string;
}) {
  function bump(delta: number) {
    onChange(Math.max(min, value + delta));
  }

  return (
    <div className={clsx("flex flex-col gap-1.5", className)}>
      {label ? (
        <span className="text-xs font-medium text-slate-600">{label}</span>
      ) : null}
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          aria-label="감소"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm active:bg-slate-100"
          onClick={() => bump(-1)}
        >
          <Minus className="h-5 w-5" />
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-center text-lg font-semibold tabular-nums shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          value={value || ""}
          onChange={(e) => onChange(Math.max(min, Number(e.target.value) || 0))}
        />
        <button
          type="button"
          aria-label="증가"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 shadow-sm active:bg-indigo-100"
          onClick={() => bump(1)}
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}