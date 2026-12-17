import { clsx } from "clsx";
import { Card } from "@/components/ui/Card";
import { formatCurrency } from "@/lib/format";

export function KpiCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: number;
  sub?: string;
  accent?: "blue" | "slate" | "green" | "red" | "violet";
}) {
  const accentStyles = {
    blue: "from-indigo-500/15 to-transparent ring-indigo-500/20",
    green: "from-emerald-500/15 to-transparent ring-emerald-500/20",
    red: "from-rose-500/15 to-transparent ring-rose-500/20",
    violet: "from-violet-500/15 to-transparent ring-violet-500/20",
    slate: "from-slate-400/10 to-transparent ring-slate-200",
  };
  const dot = {
    blue: "bg-indigo-500",
    green: "bg-emerald-500",
    red: "bg-rose-500",
    violet: "bg-violet-500",
    slate: "bg-slate-400",
  };
  const key = accent ?? "slate";

  return (
    <Card
      className={clsx(
        "relative overflow-hidden p-5 ring-1 ring-inset",
        accentStyles[key],
      )}
    >
      <div
        className={clsx(
          "absolute -right-4 -top-4 h-24 w-24 rounded-full opacity-40 blur-2xl",
          key === "blue" && "bg-indigo-400",
          key === "green" && "bg-emerald-400",
          key === "red" && "bg-rose-400",
          key === "violet" && "bg-violet-400",
          key === "slate" && "bg-slate-300",
        )}
      />
      <div className="relative">
        <div className="flex items-center gap-2">
          <span className={clsx("h-1.5 w-1.5 rounded-full", dot[key])} />
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {label}
          </p>
        </div>
        <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
          {formatCurrency(value)}
        </p>
        {sub ? (
          <p className="mt-2 text-xs leading-relaxed text-slate-500">{sub}</p>
        ) : null}
      </div>
    </Card>
  );
}
