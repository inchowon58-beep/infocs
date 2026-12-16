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
  accent?: "blue" | "slate" | "green" | "red";
}) {
  const border =
    accent === "blue"
      ? "border-l-blue-600"
      : accent === "green"
        ? "border-l-emerald-600"
        : accent === "red"
          ? "border-l-red-500"
          : "border-l-slate-400";
  return (
    <Card className={`border-l-4 ${border} p-4`}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">
        {formatCurrency(value)}
      </p>
      {sub ? <p className="mt-1 text-xs text-slate-400">{sub}</p> : null}
    </Card>
  );
}