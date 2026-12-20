import { Card } from "@/components/ui/Card";

export type PageSummaryItem = {
  label: string;
  value: string;
  emphasize?: boolean;
};

export function PageMonthSummary({
  year,
  month,
  items,
}: {
  year: number;
  month: number;
  items: PageSummaryItem[];
}) {
  if (items.length === 0) return null;

  return (
    <Card className="mb-4 border-slate-200 bg-gradient-to-br from-slate-50 via-white to-slate-50 p-4 shadow-sm">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {year}년 {month}월 한눈에 보기
      </p>
      <dl
        className={`grid gap-3 ${
          items.length >= 4
            ? "grid-cols-2 sm:grid-cols-4"
            : items.length === 3
              ? "grid-cols-3"
              : "grid-cols-2"
        }`}
      >
        {items.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="text-xs text-slate-500">{item.label}</dt>
            <dd
              className={`mt-0.5 truncate text-base font-semibold tabular-nums ${
                item.emphasize ? "text-emerald-700" : "text-slate-900"
              }`}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}