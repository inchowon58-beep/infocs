"use client";

import { useMemo, useState } from "react";
import { MonthSelector } from "@/components/MonthSelector";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { useAppData } from "@/hooks/useAppData";
import { monthDashboardTotals } from "@/lib/calculations";
import { formatCurrency } from "@/lib/format";

export function TaxReport() {
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const totals = useMemo(() => {
    if (!data) return null;
    return monthDashboardTotals(data, year, month);
  }, [data, year, month]);

  if (!ready || !data || !totals) return <p className="text-sm text-slate-500">로딩…</p>;

  function updateSettings(
    field: "vatRate" | "corporateTaxRate" | "purchaseVatDeductible",
    value: number | boolean,
  ) {
    if (!data) return;
    commit({
      ...data,
      settings: { ...data.settings, [field]: value },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-bold">세무 / 순수익 리포트</h1>
        <MonthSelector year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
      </div>

      <Card className="p-4">
        <h2 className="text-sm font-semibold">세율 설정 (수정 가능)</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <Label>부가세율 (%)</Label>
            <Input
              type="number"
              value={data.settings.vatRate}
              onChange={(e) => updateSettings("vatRate", Number(e.target.value))}
            />
          </div>
          <div>
            <Label>법인/종합세율 (%)</Label>
            <Input
              type="number"
              value={data.settings.corporateTaxRate}
              onChange={(e) => updateSettings("corporateTaxRate", Number(e.target.value))}
            />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={data.settings.purchaseVatDeductible}
                onChange={(e) => updateSettings("purchaseVatDeductible", e.target.checked)}
              />
              매입세액 공제
            </label>
          </div>
        </div>
        <Button className="mt-3" type="button" variant="secondary" onClick={() => commit(data)}>
          설정 저장
        </Button>
      </Card>

      <Card className="overflow-hidden">
        <table className="data-table min-w-full">
          <tbody>
            <tr><td>총 매출</td><td>{formatCurrency(totals.totalRevenue)}</td></tr>
            <tr><td>매입원가</td><td>{formatCurrency(totals.totalCost)}</td></tr>
            <tr>
              <td>운영비용 (일반)</td>
              <td>{formatCurrency(totals.totalVariableExpenses)}</td>
            </tr>
            <tr>
              <td>운영비용 (고정비)</td>
              <td>{formatCurrency(totals.totalFixedExpenses)}</td>
            </tr>
            <tr>
              <td>운영비용 합계</td>
              <td>{formatCurrency(totals.totalExpenses)}</td>
            </tr>
            <tr><td>인건비</td><td>{formatCurrency(totals.totalPayroll)}</td></tr>
            <tr><td>영업이익</td><td className="font-semibold">{formatCurrency(totals.operatingProfit)}</td></tr>
            <tr><td>예상 부가세</td><td>{formatCurrency(totals.vatEstimate)}</td></tr>
            <tr><td>예상 법인/종합세</td><td>{formatCurrency(totals.taxEstimate)}</td></tr>
            <tr><td>세후 순수익</td><td className="font-semibold text-blue-800">{formatCurrency(totals.afterTaxProfit)}</td></tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}