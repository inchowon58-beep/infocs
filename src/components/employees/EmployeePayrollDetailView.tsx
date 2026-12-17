"use client";

import { useMemo } from "react";
import { clsx } from "clsx";
import {
  Banknote,
  Building2,
  HandCoins,
  HeartCrack,
  PiggyBank,
  Stethoscope,
  ShoppingBag,
  Dog,
} from "lucide-react";
import { buildEmployeePayrollDetail } from "@/lib/employee-payroll-detail";
import {
  asMoney,
  incentiveRateLabels,
} from "@/lib/employee-incentive-labels";
import {
  formatCurrency,
  formatDate,
  speciesLabel,
} from "@/lib/format";
import type { AppData, Employee } from "@/lib/types";

function PayrollStatCard({
  label,
  value,
  sub,
  icon: Icon,
  variant = "slate",
}: {
  label: string;
  value: number;
  sub?: string;
  icon: typeof Banknote;
  variant?: "blue" | "violet" | "amber" | "emerald" | "rose" | "cyan" | "slate";
}) {
  const amount = asMoney(value);
  const styles: Record<string, string> = {
    blue: "border-blue-100 bg-gradient-to-br from-blue-50 to-white text-blue-950 ring-blue-500/10",
    violet:
      "border-violet-100 bg-gradient-to-br from-violet-50 to-white text-violet-950 ring-violet-500/10",
    amber:
      "border-amber-100 bg-gradient-to-br from-amber-50 to-white text-amber-950 ring-amber-500/10",
    emerald:
      "border-emerald-100 bg-gradient-to-br from-emerald-50 to-white text-emerald-950 ring-emerald-500/10",
    rose: "border-rose-100 bg-gradient-to-br from-rose-50 to-white text-rose-950 ring-rose-500/10",
    cyan: "border-cyan-100 bg-gradient-to-br from-cyan-50 to-white text-cyan-950 ring-cyan-500/10",
    slate:
      "border-slate-200 bg-gradient-to-br from-slate-50 to-white text-slate-900 ring-slate-500/10",
  };
  const iconBg: Record<string, string> = {
    blue: "bg-blue-600 text-white",
    violet: "bg-violet-600 text-white",
    amber: "bg-amber-600 text-white",
    emerald: "bg-emerald-600 text-white",
    rose: "bg-rose-600 text-white",
    cyan: "bg-cyan-600 text-white",
    slate: "bg-slate-600 text-white",
  };
  return (
    <div
      className={clsx(
        "flex flex-col rounded-xl border p-3 shadow-sm ring-1 transition-shadow hover:shadow-md",
        styles[variant],
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium leading-snug opacity-90">{label}</p>
        <span
          className={clsx(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm",
            iconBg[variant],
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-lg font-bold tabular-nums tracking-tight">
        {formatCurrency(amount)}
      </p>
      {sub ? <p className="mt-1 text-[11px] opacity-70">{sub}</p> : null}
    </div>
  );
}

export function EmployeePayrollDetailView({
  employee,
  data,
  year,
  month,
}: {
  employee: Employee;
  data: AppData;
  year: number;
  month: number;
}) {
  const detail = useMemo(
    () => buildEmployeePayrollDetail(data, employee, year, month),
    [data, employee, year, month],
  );

  const rateLabels = useMemo(
    () => incentiveRateLabels(employee, data),
    [employee, data],
  );

  const adoptionTableTotals = useMemo(() => {
    let adoption = 0;
    let product = 0;
    let safeMedical = 0;
    let total = 0;
    for (const { economics } of detail.adoptions) {
      adoption += asMoney(economics.adoptionIncentive);
      product += asMoney(economics.productIncentive);
      safeMedical += asMoney(economics.safeMedicalIncentive);
      total += asMoney(economics.totalIncentive);
    }
    return {
      adoption: Math.round(adoption),
      product: Math.round(product),
      safeMedical: Math.round(safeMedical),
      total: Math.round(total),
    };
  }, [detail.adoptions]);

  const stats = detail.stats;
  const prorated = detail.proratedBase;
  const incentiveTotal = detail.incentiveTotal;
  const totalGross = detail.totalGross;

  return (
    <div className="space-y-6 text-sm text-slate-900">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-emerald-50/30 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            예상 총 급여
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-950">
            {formatCurrency(totalGross)}
          </p>
          <p className="mt-3 text-xs text-emerald-900">
            일할 {formatCurrency(prorated)} + 인센{" "}
            {formatCurrency(incentiveTotal)}
          </p>
        </div>
        <div className="rounded-2xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 via-white to-violet-50/30 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-800">
            인센티브 합계
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-violet-950">
            {formatCurrency(incentiveTotal)}
          </p>
          {detail.promotionMonthlyBonus > 0 ? (
            <p className="mt-3 text-xs text-violet-900">
              프로모션 포함{" "}
              {formatCurrency(detail.promotionMonthlyBonus)}
            </p>
          ) : (
            <p className="mt-3 text-xs text-violet-900">
              분양·용품·안심·호텔·파양 합산
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
          <p className="text-[10px] font-medium text-slate-500">분양 건수</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
            {stats.adoptionCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
          <p className="text-[10px] font-medium text-slate-500">월 매출</p>
          <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
            {formatCurrency(stats.totalRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
          <p className="text-[10px] font-medium text-slate-500">마진</p>
          <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
            {formatCurrency(stats.totalMargin)}
          </p>
        </div>
      </div>

      <section>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          기본급
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <PayrollStatCard
            label="월 기본급 (계약)"
            value={detail.baseSalaryMonthly}
            icon={Banknote}
            variant="blue"
          />
          <PayrollStatCard
            label="일할 기본급"
            value={detail.proratedBase}
            sub="선택 월 · 오늘 기준 일할"
            icon={PiggyBank}
            variant="slate"
          />
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          인센티브
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <PayrollStatCard
            label={`분양 (${rateLabels.adoption})`}
            value={detail.incentiveAdoption}
            icon={Dog}
            variant="blue"
          />
          <PayrollStatCard
            label={`용품 (${rateLabels.product})`}
            value={detail.incentiveProduct}
            icon={ShoppingBag}
            variant="amber"
          />
          <PayrollStatCard
            label={`안심메디컬 (${rateLabels.safeMedical})`}
            value={detail.incentiveSafeMedical}
            icon={Stethoscope}
            variant="cyan"
          />
          <PayrollStatCard
            label={`호텔 (${rateLabels.hotel})`}
            value={detail.incentiveHotel}
            icon={Building2}
            variant="violet"
          />
          <PayrollStatCard
            label={`파양 (${rateLabels.surrender})`}
            value={detail.incentiveSurrender}
            icon={HeartCrack}
            variant="rose"
          />
          <PayrollStatCard
            label="인센티브 총액"
            value={detail.incentiveTotal}
            icon={HandCoins}
            variant="emerald"
          />
        </div>
      </section>

      <section>
        <h3 className="font-semibold text-slate-900">
          분양 실적 {detail.adoptions.length}건
        </h3>
        {detail.adoptions.length === 0 ? (
          <p className="mt-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-slate-500">
            해당 월 분양 실적이 없습니다.
          </p>
        ) : (
          <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
            <table className="data-table min-w-full text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th>분양일</th>
                  <th>번호</th>
                  <th>구분</th>
                  <th>매출</th>
                  <th>분양인센</th>
                  <th>용품인센</th>
                  <th>안심인센</th>
                  <th>합계</th>
                </tr>
              </thead>
              <tbody>
                {detail.adoptions.map(({ record, economics }) => (
                  <tr key={record.id}>
                    <td>{formatDate(record.saleDate!)}</td>
                    <td>{record.managementNo}</td>
                    <td>{speciesLabel(record.species)}</td>
                    <td>{formatCurrency(record.saleAmount)}</td>
                    <td>{formatCurrency(economics.adoptionIncentive)}</td>
                    <td>{formatCurrency(economics.productIncentive)}</td>
                    <td>{formatCurrency(economics.safeMedicalIncentive)}</td>
                    <td className="font-medium">
                      {formatCurrency(economics.totalIncentive)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-semibold">
                <tr>
                  <td colSpan={4} className="text-right">
                    분양 실적 합계
                  </td>
                  <td>{formatCurrency(adoptionTableTotals.adoption)}</td>
                  <td>{formatCurrency(adoptionTableTotals.product)}</td>
                  <td>{formatCurrency(adoptionTableTotals.safeMedical)}</td>
                  <td>{formatCurrency(adoptionTableTotals.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <h3 className="font-semibold text-slate-900">
            호텔 {detail.hotels.length}건
          </h3>
          {detail.hotels.length === 0 ? (
            <p className="mt-2 text-slate-500">없음</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-slate-700">
              {detail.hotels.map((h) => (
                <li
                  key={h.id}
                  className="flex justify-between gap-2 rounded-md bg-white px-2 py-1.5 text-xs shadow-sm"
                >
                  <span>
                    {formatDate(h.checkIn)} · {h.petName}
                  </span>
                  <span className="font-medium">
                    {formatCurrency(h.totalAmount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <h3 className="font-semibold text-slate-900">
            파양 {detail.surrenders.length}건
          </h3>
          {detail.surrenders.length === 0 ? (
            <p className="mt-2 text-slate-500">없음</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-slate-700">
              {detail.surrenders.map((s) => (
                <li
                  key={s.id}
                  className="flex justify-between gap-2 rounded-md bg-white px-2 py-1.5 text-xs shadow-sm"
                >
                  <span>
                    {formatDate(s.intakeDate)} · {s.petName} (
                    {speciesLabel(s.species)})
                  </span>
                  <span className="font-medium">
                    {formatCurrency(s.managementFee)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}