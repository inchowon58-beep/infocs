"use client";

import { useMemo, useState } from "react";
import { clsx } from "clsx";
import { KpiCard } from "@/components/KpiCard";
import { MonthSelector } from "@/components/MonthSelector";
import { Card, CardHeader } from "@/components/ui/Card";
import { useAppData } from "@/hooks/useAppData";
import {
  calcTotalEmployeeIncentive,
  dashboardTotalsForRange,
  employeeAdoptionDealIncentive,
  employeeMonthStats,
  isInDateRange,
} from "@/lib/calculations";
import {
  DASHBOARD_KPI_PRESETS,
  resolveDashboardKpiRange,
  type DashboardKpiPreset,
} from "@/lib/dashboard-range";
import { formatCurrency, formatPercent, speciesLabel } from "@/lib/format";
import { petTotalAcquisitionCostForRecord } from "@/lib/pet-stock-cost";
import { useSession } from "@/components/layout/AppShell";
import { PromotionAdmin } from "@/components/promotions/PromotionAdmin";
import { PromotionBanners } from "@/components/promotions/PromotionBanners";
import { PhoneCallDashboard } from "@/components/dashboard/PhoneCallDashboard";
import { useListPagination } from "@/hooks/useListPagination";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import { isMasterFinance } from "@/lib/permissions";

export function MasterDashboard() {
  const user = useSession();
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [kpiPreset, setKpiPreset] = useState<DashboardKpiPreset>("this_month");

  const kpiRange = useMemo(
    () => resolveDashboardKpiRange(kpiPreset, year, month, now),
    [kpiPreset, year, month, now],
  );

  const totals = useMemo(() => {
    if (!data) return null;
    return dashboardTotalsForRange(data, kpiRange.start, kpiRange.end, now);
  }, [data, kpiRange, now]);

  const categoryRows = useMemo(() => {
    if (!data) return [];
    const { start, end } = kpiRange;
    let dogRev = 0,
      dogCost = 0,
      catRev = 0,
      catCost = 0,
      hotel = 0,
      surrender = 0;
    for (const a of data.adoptions) {
      if (!a.saleDate || !isInDateRange(a.saleDate, start, end)) continue;
      if (a.species === "dog") {
        dogRev += a.saleAmount;
        dogCost += petTotalAcquisitionCostForRecord(a);
      } else {
        catRev += a.saleAmount;
        catCost += petTotalAcquisitionCostForRecord(a);
      }
    }
    for (const h of data.hotels) {
      if (isInDateRange(h.checkIn, start, end)) hotel += h.totalAmount;
    }
    for (const s of data.surrenders) {
      if (isInDateRange(s.intakeDate, start, end)) surrender += s.managementFee;
    }
    const rev = dogRev + catRev + hotel + surrender;
    const row = (name: string, revenue: number, cost: number) => ({
      name,
      revenue,
      cost,
      margin: revenue - cost,
      share: rev > 0 ? (revenue / rev) * 100 : 0,
    });
    return [
      row("강아지분양", dogRev, dogCost),
      row("고양이분양", catRev, catCost),
      row("호텔", hotel, 0),
      row("파양", surrender, 0),
    ];
  }, [data, kpiRange]);

  const employeeRows = useMemo(() => {
    if (!data) return [];
    return data.employees
      .filter((e) => e.isActive)
      .map((e) => {
        const stats = employeeMonthStats(data, e.username, year, month);
        const incentive = calcTotalEmployeeIncentive(data, e, year, month);
        const dealIncentive = employeeAdoptionDealIncentive(
          data,
          e.username,
          year,
          month,
        );
        return { employee: e, stats, incentive, dealIncentive };
      });
  }, [data, year, month]);

  const employeeTablePagination = useListPagination(employeeRows);

  if (!ready || !data || !totals) {
    return <p className="text-sm text-slate-500">집계 중…</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-heading">종합 대시보드</h1>
          <p className="page-subheading">
            매출·손익 요약 · 직원 실적({year}년 {month}월)
          </p>
        </div>
        <MonthSelector
          year={year}
          month={month}
          onChange={(y, m) => {
            setYear(y);
            setMonth(m);
          }}
        />
      </div>

      <PromotionBanners data={data} />

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-slate-900">매출·손익 요약</h2>
          <div className="flex flex-wrap gap-1.5">
            {DASHBOARD_KPI_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={clsx(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  kpiPreset === p.id
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
                onClick={() => setKpiPreset(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-500">
          {kpiRange.label} ({kpiRange.start} ~ {kpiRange.end}) 기준
        </p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard label="총 매출액" value={totals.totalRevenue} accent="blue" />
          <KpiCard label="총 매입원가" value={totals.totalCost} />
          <KpiCard
            label="총 운영비용(지출)"
            value={totals.totalExpenses}
            sub={`일반 ${formatCurrency(totals.totalVariableExpenses)} · 고정비 ${formatCurrency(totals.totalFixedExpenses)}`}
          />
          <KpiCard label="총 인건비(급여+인센티브)" value={totals.totalPayroll} />
          <KpiCard
            label="영업이익(순수익)"
            value={totals.operatingProfit}
            accent="green"
          />
          <KpiCard
            label="예상 세후 순수익"
            value={totals.afterTaxProfit}
            sub={`과세매출 기준 부가세 ${formatCurrency(totals.vatEstimate)} · 법인·종합 ${formatCurrency(totals.taxEstimate)}`}
            accent="violet"
          />
        </div>
      </section>

      <Card>
        <CardHeader title="카테고리별 매출·마진" />
        <div className="overflow-x-auto p-2">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>구분</th>
                <th>매출</th>
                <th>원가</th>
                <th>마진</th>
                <th>비중</th>
              </tr>
            </thead>
            <tbody>
              {categoryRows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>{formatCurrency(r.revenue)}</td>
                  <td>{formatCurrency(r.cost)}</td>
                  <td>{formatCurrency(r.margin)}</td>
                  <td>{formatPercent(r.share)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader title="직원별 실적 요약" />
          <div className="overflow-x-auto">
            <table className="data-table min-w-full">
              <thead>
                <tr>
                  <th>직원</th>
                  <th>분양</th>
                  <th>매출</th>
                  <th>마진</th>
                  <th>인센티브</th>
                </tr>
              </thead>
              <tbody>
                {employeeTablePagination.pagedItems.map(
                  ({ employee, stats, incentive, dealIncentive }) => (
                    <tr key={employee.username}>
                      <td>{employee.name}</td>
                      <td>{stats.adoptionCount}건</td>
                      <td>{formatCurrency(stats.totalRevenue)}</td>
                      <td>{formatCurrency(stats.totalMargin)}</td>
                      <td>
                        <span
                          title={`분양·용품·안심 건별 ${formatCurrency(dealIncentive)}`}
                        >
                          {formatCurrency(incentive)}
                        </span>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <ListPaginationBar pagination={employeeTablePagination} />
        </Card>
      </div>

      <PhoneCallDashboard />

      {isMasterFinance(user) ? (
        <PromotionAdmin
          data={data}
          commit={commit}
          year={year}
          month={month}
        />
      ) : (
        <p className="text-sm text-slate-500">
          프로모션·급여 보너스 설정은 마스터 관리자만 변경할 수 있습니다.
        </p>
      )}

      <p className="text-xs text-slate-400">
        분양 구분: {speciesLabel("dog")} / {speciesLabel("cat")} · 로컬 저장소 또는
        Supabase 연동 데이터 기준 실시간 집계
      </p>
    </div>
  );
}