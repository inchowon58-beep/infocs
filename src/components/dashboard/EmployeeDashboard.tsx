"use client";

import { useMemo, useState } from "react";
import { MonthSelector } from "@/components/MonthSelector";
import { Card } from "@/components/ui/Card";
import { EmployeePayrollDetailView } from "@/components/employees/EmployeePayrollDetailView";
import { PromotionBanners } from "@/components/promotions/PromotionBanners";
import { useAppData } from "@/hooks/useAppData";
import { calcSeverance, calcTotalEmployeeIncentive } from "@/lib/calculations";
import { findEmployee } from "@/lib/auth/credentials";
import { formatCurrency, formatDate } from "@/lib/format";
import { useSession } from "@/components/layout/AppShell";

export function EmployeeDashboard() {
  const user = useSession();
  const { data, ready } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const username = user?.username ?? "";

  const emp = data && username ? findEmployee(data, username) : undefined;

  const severance = useMemo(() => {
    if (!emp || !data) return null;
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
    return calcSeverance(emp.hireDate, wages);
  }, [emp, data, year, month]);

  if (!user) {
    return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  }
  if (!ready || !data || !emp) {
    return <p className="text-sm text-slate-500">로딩 중…</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-heading">내 급여·실적</h1>
          <p className="text-sm text-slate-500">
            {emp.name} ({emp.title}) · 관리자 화면과 동일한 급여 상세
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

      <EmployeePayrollDetailView
        employee={emp}
        data={data}
        year={year}
        month={month}
      />

      {severance ? (
        <Card className="p-4">
          <h3 className="text-sm font-semibold">예상 퇴직금</h3>
          <p className="mt-1 text-xs text-slate-500">
            최근 3개월 (기본급+인센) 평균 → 1일 평균임금 × 30일 × 근속연수
          </p>
          <p className="mt-2 text-sm text-slate-600">
            근속 {severance.tenureDays}일 (
            {severance.tenureYears.toFixed(2)}년) · 1일 평균임금{" "}
            {formatCurrency(severance.avgDailyWage)}
          </p>
          <p className="mt-1 text-lg font-semibold">
            {formatCurrency(severance.estimatedSeverance)}
          </p>
          {!severance.oneYearReached ? (
            <p className="mt-1 text-xs text-amber-800">
              1년 미만 근속 — 퇴직금 0원 (1년 예정:{" "}
              {formatDate(severance.oneYearDate)})
            </p>
          ) : (
            <p className="mt-1 text-xs text-emerald-700">
              {severance.tenureYears.toFixed(2)}년 × 30일 ×{" "}
              {formatCurrency(severance.avgDailyWage)}
            </p>
          )}
        </Card>
      ) : null}
    </div>
  );
}