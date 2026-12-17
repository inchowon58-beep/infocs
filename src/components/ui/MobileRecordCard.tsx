"use client";

import { clsx } from "clsx";
import { ChevronRight } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";

export function MobileRecordCard({
  title,
  subtitle,
  badge,
  meta,
  onClick,
  actions,
  className,
}: {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  meta?: { label: string; value: string }[];
  onClick?: () => void;
  actions?: ReactNode;
  className?: string;
}) {
  function onKeyDown(e: KeyboardEvent) {
    if (!onClick) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick();
    }
  }

  const base = clsx(
    "rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm",
    className,
  );

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold text-slate-900">
              {title}
            </h3>
            {badge}
          </div>
          {subtitle ? (
            <p className="mt-0.5 truncate text-sm text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        {onClick ? (
          <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-slate-400" />
        ) : null}
      </div>
      {meta && meta.length > 0 ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          {meta.map((m) => (
            <div key={m.label}>
              <dt className="text-slate-500">{m.label}</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{m.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );

  return (
    <div className={base}>
      {onClick ? (
        <div
          role="button"
          tabIndex={0}
          className="-m-1 cursor-pointer rounded-lg p-1 text-left active:bg-slate-50"
          onClick={onClick}
          onKeyDown={onKeyDown}
        >
          {body}
        </div>
      ) : (
        body
      )}
      {actions ? (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {actions}
        </div>
      ) : null}
    </div>
  );
}