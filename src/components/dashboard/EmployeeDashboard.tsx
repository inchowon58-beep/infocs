"use client";

import { useMemo } from "react";
import { KpiCard } from "@/components/KpiCard";
import { Card, CardHeader } from "@/components/ui/Card";
import { useAppData } from "@/hooks/useAppData";
import {
  adjustmentForMonth,
  calcSeverance,
  calcTotalEmployeeIncentive,
  employeeAdoptionDealIncentive,
  employeeMonthStats,
  isInMonth,
  proratedBaseSalary,
} from "@/lib/calculations";
import { adoptionBelongsToEmployee } from "@/lib/staff";
import { calcAdoptionDealEconomics } from "@/lib/adoption-economics";
import { findEmployee } from "@/lib/auth/credentials";
import { formatCurrency, formatDate, speciesLabel } from "@/lib/format";
import { PromotionBanners } from "@/components/promotions/PromotionBanners";
import { useSession } from "@/components/layout/AppShell";

export function EmployeeDashboard() {
  const user = useSession();
  const { data, ready } = useAppData();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const username = user?.username ?? "";

  const emp = data && username ? findEmployee(data, username) : undefined;

  const stats = useMemo(() => {
    if (!data || !username) return null;
    return employeeMonthStats(data, username, year, month);
  }, [data, username, year, month]);

  const dealIncentive =
    data && username
      ? employeeAdoptionDealIncentive(data, username, year, month)
      : 0;
  const incentive =
    emp && data ? calcTotalEmployeeIncentive(data, emp, year, month) : 0;
  const adj = data && username
    ? adjustmentForMonth(data.adjustments, username, year, month)
    : 0;
  const prorated = emp ? proratedBaseSalary(emp.baseSalary, year, month) : 0;
  const expectedPay = prorated + incentive + adj;

  let severance = null as ReturnType<typeof calcSeverance> | null;
  if (emp && data) {
    const wages: number[] = [];
    for (let i = 0; i < 3; i++) {
      let m = month - i;
      let y = year;
      while (m <= 0) {
        m += 12;
        y -= 1;
      }
      const inc = calcTotalEmployeeIncentive(data, emp, y, m);
      wages.push(emp.baseSalary + inc);
    }
    severance = calcSeverance(emp.hireDate, wages);
  }

  const myRecords = useMemo(() => {
    if (!data) return { adoptions: [], hotels: [], surrenders: [] };
    return {
      adoptions: data.adoptions.filter(
        (a) =>
          a.saleDate &&
          isInMonth(a.saleDate, year, month) &&
          adoptionBelongsToEmployee(data, a, username),
      ),
      hotels: data.hotels.filter(
        (h) =>
          h.staffUsername === username &&
          isInMonth(h.checkIn, year, month),
      ),
      surrenders: data.surrenders.filter(
        (s) =>
          s.staffUsername === username &&
          isInMonth(s.intakeDate, year, month),
      ),
    };
  }, [data, username, year, month]);

  if (!user) {
    return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  }
  if (!ready || !data || !emp || !stats) {
    return <p className="text-sm text-slate-500">로딩 중…</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-bold">내 급여 및 실적 대시보드</h1>
        <p className="text-sm text-slate-500">
          {year}년 {month}월 · {emp.name} ({emp.title})
        </p>
      </div>

      <PromotionBanners data={data} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="이번 달 기본급(월액)" value={emp.baseSalary} />
        <KpiCard label="누적 매출" value={stats.totalRevenue} accent="blue" />
        <KpiCard
          label="확정 인센티브"
          value={incentive}
          sub={
            dealIncentive > 0
              ? `분양·용품·안심 건별 ${formatCurrency(dealIncentive)}`
              : undefined
          }
          accent="green"
        />
        <KpiCard
          label="오늘 기준 예상 수령액"
          value={expectedPay}
          sub="일할 기본급 + 인센티브 + 수동조정"
        />
      </div>

      <Card className="p-4">
        <h3 className="text-sm font-semibold">이번 달 실적 상세</h3>
        <ul className="mt-2 space-y-1 text-sm text-slate-600">
          <li>분양 {stats.adoptionCount}건 · 매출 {formatCurrency(stats.adoptionRevenue)} · 마진 {formatCurrency(stats.adoptionMargin)}</li>
          <li>호텔 매출 {formatCurrency(stats.hotelRevenue)}</li>
          <li>파양 매출 {formatCurrency(stats.surrenderRevenue)}</li>
          <li>수동 조정 {formatCurrency(adj)}</li>
        </ul>
      </Card>

      {severance ? (
        <Card className="p-4">
          <h3 className="text-sm font-semibold">예상 퇴직금</h3>
          <p className="mt-2 text-sm text-slate-600">
            근속 {severance.tenureDays}일 · 1일 평균임금 {formatCurrency(severance.avgDailyWage)}
          </p>
          <p className="mt-1 text-lg font-semibold">
            {formatCurrency(severance.estimatedSeverance)}
          </p>
          {!severance.oneYearReached ? (
            <p className="mt-1 text-xs text-slate-500">
              1년 미만 · 1년 예정일: {formatDate(severance.oneYearDate)}
            </p>
          ) : (
            <p className="mt-1 text-xs text-emerald-700">1년 이상 근속</p>
          )}
        </Card>
      ) : null}

      <Card>
        <CardHeader title="내가 처리한 실적" />
        <div className="grid gap-4 p-4 lg:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-slate-500">분양</p>
            <ul className="mt-1 text-sm">
              {myRecords.adoptions.map((a) => {
                const inc = calcAdoptionDealEconomics(a, data).totalIncentive;
                return (
                  <li key={a.id}>
                    {a.managementNo} {formatCurrency(a.saleAmount)}
                    {inc > 0 ? (
                      <span className="text-emerald-700">
                        {" "}
                        · 인센 {formatCurrency(inc)}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">호텔</p>
            <ul className="mt-1 text-sm">
              {myRecords.hotels.map((h) => (
                <li key={h.id}>
                  {h.petName} {formatCurrency(h.totalAmount)}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">파양</p>
            <ul className="mt-1 text-sm">
              {myRecords.surrenders.map((s) => (
                <li key={s.id}>
                  {s.petName} ({speciesLabel(s.species)})
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}