"use client";

import { useMemo, useState } from "react";
import { KpiCard } from "@/components/KpiCard";
import { MonthSelector } from "@/components/MonthSelector";
import { Card, CardHeader } from "@/components/ui/Card";
import { useAppData } from "@/hooks/useAppData";
import {
  calcTotalEmployeeIncentive,
  employeeAdoptionDealIncentive,
  employeeMonthStats,
  isInMonth,
  monthDashboardTotals,
} from "@/lib/calculations";
import { formatCurrency, formatPercent, speciesLabel } from "@/lib/format";
import { petTotalAcquisitionCostForRecord } from "@/lib/pet-stock-cost";
import { PromotionAdmin } from "@/components/promotions/PromotionAdmin";
import { PromotionBanners } from "@/components/promotions/PromotionBanners";

export function MasterDashboard() {
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const totals = useMemo(() => {
    if (!data) return null;
    return monthDashboardTotals(data, year, month);
  }, [data, year, month]);

  const categoryRows = useMemo(() => {
    if (!data) return [];
    let dogRev = 0,
      dogCost = 0,
      catRev = 0,
      catCost = 0,
      hotel = 0,
      surrender = 0;
    for (const a of data.adoptions) {
      if (!a.saleDate || !isInMonth(a.saleDate, year, month)) continue;
      if (a.species === "dog") {
        dogRev += a.saleAmount;
        dogCost += petTotalAcquisitionCostForRecord(a);
      } else {
        catRev += a.saleAmount;
        catCost += petTotalAcquisitionCostForRecord(a);
      }
    }
    for (const h of data.hotels) {
      if (isInMonth(h.checkIn, year, month)) hotel += h.totalAmount;
    }
    for (const s of data.surrenders) {
      if (isInMonth(s.intakeDate, year, month)) surrender += s.managementFee;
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
  }, [data, year, month]);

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

  if (!ready || !data || !totals) {
    return <p className="text-sm text-slate-500">집계 중…</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">종합 대시보드</h1>
          <p className="text-sm text-slate-500">
            {year}년 {month}월 자동 정산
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard label="총 매출액" value={totals.totalRevenue} accent="blue" />
        <KpiCard label="총 매입원가" value={totals.totalCost} />
        <KpiCard
          label="총 운영비용(지출)"
          value={totals.totalExpenses}
          sub={`일반 ${formatCurrency(totals.totalVariableExpenses)} · 고정비 ${formatCurrency(totals.totalFixedExpenses)}`}
        />
        <KpiCard label="총 인건비(급여+인센티브)" value={totals.totalPayroll} />
        <KpiCard label="영업이익(순수익)" value={totals.operatingProfit} accent="green" />
        <KpiCard
          label="예상 세후 순수익"
          value={totals.afterTaxProfit}
          sub={`부가세 ${formatCurrency(totals.vatEstimate)} · 법인세등 ${formatCurrency(totals.taxEstimate)}`}
          accent="slate"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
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

        <Card>
          <CardHeader title="직원별 실적 요약" />
          <div className="overflow-x-auto p-2">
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
                {employeeRows.map(({ employee, stats, incentive, dealIncentive }) => (
                  <tr key={employee.username}>
                    <td>{employee.name}</td>
                    <td>{stats.adoptionCount}건</td>
                    <td>{formatCurrency(stats.totalRevenue)}</td>
                    <td>{formatCurrency(stats.totalMargin)}</td>
                    <td>
                      <span title={`분양·용품·안심 건별 ${formatCurrency(dealIncentive)}`}>
                        {formatCurrency(incentive)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <PromotionAdmin
        data={data}
        commit={commit}
        year={year}
        month={month}
      />

      <p className="text-xs text-slate-400">
        분양 구분: {speciesLabel("dog")} / {speciesLabel("cat")} · 로컬 저장소 또는
        Supabase 연동 데이터 기준 실시간 집계
      </p>
    </div>
  );
}