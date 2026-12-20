"use client";

import { useMemo, useState } from "react";
import { MonthSelector } from "@/components/MonthSelector";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { useAppData } from "@/hooks/useAppData";
import { isInMonth, monthDashboardTotals } from "@/lib/calculations";
import { formatCurrency } from "@/lib/format";
import type { TaxSettings } from "@/lib/types";

type SettingsField = keyof Pick<
  TaxSettings,
  | "vatRate"
  | "corporateTaxRate"
  | "purchaseVatDeductible"
  | "adoptionPetSaleVatExempt"
  | "productSalesVatTaxable"
  | "safeMedicalVatTaxable"
  | "surrenderVatTaxable"
  | "hotelVatTaxable"
>;

export function TaxReport() {
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const totals = useMemo(() => {
    if (!data) return null;
    return monthDashboardTotals(data, year, month);
  }, [data, year, month]);

  const transferRevenue = useMemo(() => {
    if (!data) return 0;
    return (data.transferSettlements ?? [])
      .filter((t) => isInMonth(t.executedAt, year, month))
      .reduce((sum, t) => sum + t.revenueAmount, 0);
  }, [data, year, month]);

  if (!ready || !data || !totals) {
    return <p className="text-sm text-slate-500">로딩…</p>;
  }

  function updateSettings(field: SettingsField, value: number | boolean) {
    if (!data) return;
    commit({
      ...data,
      settings: { ...data.settings, [field]: value },
    });
  }

  const s = data.settings;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-heading">세무 / 순수익 리포트</h1>
        <MonthSelector
          year={year}
          month={month}
          onChange={(y, m) => {
            setYear(y);
            setMonth(m);
          }}
        />
      </div>

      <Card className="p-4">
        <h2 className="text-sm font-semibold">세율 설정</h2>
        <p className="mt-1 text-xs text-slate-500">
          분양(개체)은 면세, 용품·안심메디컬·파양 등은 과세 매출에만 부가세가
          산출됩니다. 아래에서 수정할 수 있습니다.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <Label>부가세율 (%)</Label>
            <Input
              type="number"
              value={s.vatRate}
              onChange={(e) =>
                updateSettings("vatRate", Number(e.target.value))
              }
            />
          </div>
          <div>
            <Label>법인·종합소득세 추정 세율 (%)</Label>
            <Input
              type="number"
              value={s.corporateTaxRate}
              onChange={(e) =>
                updateSettings("corporateTaxRate", Number(e.target.value))
              }
            />
            <p className="mt-1 text-[10px] text-slate-500">
              기본 9% (소규모 법인·개인사업자 간이 추정). 실제 과세는 달라질 수
              있습니다.
            </p>
          </div>
          <div className="flex items-end pb-6 sm:pb-0">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={s.purchaseVatDeductible}
                onChange={(e) =>
                  updateSettings("purchaseVatDeductible", e.target.checked)
                }
              />
              과세 매입원가 매입세액 공제
            </label>
          </div>
        </div>

        <h3 className="mt-4 text-xs font-semibold text-slate-700">
          부가세 과세 구분
        </h3>
        <ul className="mt-2 space-y-2 text-sm">
          <VatScopeRow
            label="분양가(개체) 면세"
            checked={s.adoptionPetSaleVatExempt}
            onChange={(v) => updateSettings("adoptionPetSaleVatExempt", v)}
            hint="체크 시 분양가는 과세 매출에서 제외"
          />
          <VatScopeRow
            label="용품 매출 과세"
            checked={s.productSalesVatTaxable}
            onChange={(v) => updateSettings("productSalesVatTaxable", v)}
          />
          <VatScopeRow
            label="안심메디컬 매출 과세"
            checked={s.safeMedicalVatTaxable}
            onChange={(v) => updateSettings("safeMedicalVatTaxable", v)}
          />
          <VatScopeRow
            label="파양 수수료 과세"
            checked={s.surrenderVatTaxable}
            onChange={(v) => updateSettings("surrenderVatTaxable", v)}
          />
          <VatScopeRow
            label="호텔 매출 과세"
            checked={s.hotelVatTaxable}
            onChange={(v) => updateSettings("hotelVatTaxable", v)}
          />
        </ul>
      </Card>

      <Card className="overflow-hidden">
        <table className="data-table min-w-full">
          <tbody>
            <tr>
              <td>총 매출</td>
              <td>{formatCurrency(totals.totalRevenue)}</td>
            </tr>
            <tr className="bg-slate-50/80 text-slate-600">
              <td className="pl-6">↳ 면세 매출 (분양가 등)</td>
              <td>{formatCurrency(totals.vatExemptRevenue)}</td>
            </tr>
            <tr className="bg-slate-50/80 text-slate-600">
              <td className="pl-6">↳ 과세 매출 (용품·안심·파양 등)</td>
              <td>{formatCurrency(totals.vatTaxableRevenue)}</td>
            </tr>
            {transferRevenue !== 0 ? (
              <tr className="bg-slate-50/80 text-slate-600">
                <td className="pl-6">↳ 업체 간 이관 매출 조정 (±)</td>
                <td>{formatCurrency(transferRevenue)}</td>
              </tr>
            ) : null}
            <tr>
              <td>매입원가</td>
              <td>{formatCurrency(totals.totalCost)}</td>
            </tr>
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
            <tr>
              <td>인건비</td>
              <td>{formatCurrency(totals.totalPayroll)}</td>
            </tr>
            <tr>
              <td>영업이익</td>
              <td className="font-semibold">
                {formatCurrency(totals.operatingProfit)}
              </td>
            </tr>
            <tr>
              <td>예상 납부 부가세</td>
              <td>{formatCurrency(totals.vatEstimate)}</td>
            </tr>
            <tr>
              <td>예상 법인·종합소득세</td>
              <td>{formatCurrency(totals.taxEstimate)}</td>
            </tr>
            <tr>
              <td>세후 순수익</td>
              <td className="font-semibold text-blue-800">
                {formatCurrency(totals.afterTaxProfit)}
              </td>
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function VatScopeRow({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-2">
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>{label}</span>
      </label>
      {hint ? (
        <span className="text-xs text-slate-500">{hint}</span>
      ) : null}
    </li>
  );
}