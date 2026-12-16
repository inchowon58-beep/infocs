"use client";

import { useMemo, useState } from "react";
import { EmployeePayrollDetailModal } from "@/components/employees/EmployeePayrollDetailModal";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input, Label, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import {
  adjustmentForMonth,
  calcTotalEmployeeIncentive,
  employeeAdoptionDealIncentive,
  employeeMonthStats,
  proratedBaseSalary,
} from "@/lib/calculations";
import { defaultIncentivePolicy } from "@/lib/adoption-economics";
import { formatCurrency } from "@/lib/format";
import { newId } from "@/lib/store/storage";
import type { Employee, IncentiveType } from "@/lib/types";

export function EmployeeManager() {
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<Employee | null>(null);
  const [adjUser, setAdjUser] = useState("");
  const [adjAmount, setAdjAmount] = useState(0);
  const [adjNote, setAdjNote] = useState("");
  const [payrollDetailUsername, setPayrollDetailUsername] = useState<
    string | null
  >(null);

  const payrollDetailEmployee = useMemo(() => {
    if (!payrollDetailUsername || !data) return null;
    return (
      data.employees.find((e) => e.username === payrollDetailUsername) ?? null
    );
  }, [data, payrollDetailUsername]);

  function openNew() {
    setForm({
      id: newId(),
      username: "",
      password: "",
      role: "employee",
      name: "",
      title: "",
      phone: "",
      hireDate: new Date().toISOString().slice(0, 10),
      baseSalary: 2_000_000,
      incentiveType: "margin_percent",
      incentiveConfig: { marginPercent: 10 },
      isActive: true,
    });
    setModal(true);
  }

  function saveEmployee() {
    if (!data || !form) return;
    const list = [...(Array.isArray(data.employees) ? data.employees : [])];
    const idx = list.findIndex((e) => e.id === form.id);
    const normalized = { ...form, id: form.username || form.id };
    if (idx >= 0) list[idx] = normalized;
    else list.push(normalized);
    commit({ ...data, employees: list });
    setModal(false);
  }

  function saveAdjustment() {
    if (!data || !adjUser) return;
    commit({
      ...data,
      adjustments: [
        ...(Array.isArray(data.adjustments) ? data.adjustments : []),
        {
          id: newId(),
          employeeUsername: adjUser,
          year,
          month,
          amount: adjAmount,
          note: adjNote || "수동조정",
        },
      ],
    });
    setAdjAmount(0);
    setAdjNote("");
  }

  if (!ready || !data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  const employees = Array.isArray(data.employees) ? data.employees : [];
  const adjustments = Array.isArray(data.adjustments) ? data.adjustments : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">직원 및 급여·인센티브 설정</h1>
        <Button type="button" onClick={openNew}>직원 추가</Button>
      </div>

      <Card className="p-4">
        <h3 className="text-sm font-semibold">판매 인센티브 기본 요율 (전 직원)</h3>
        <p className="mt-1 text-xs text-slate-500">
          분양·용품·안심메디컬 — 직원별 개별 설정 시 아래보다 우선 적용됩니다.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <Label>분양 마진 %</Label>
            <Input
              type="number"
              value={data.settings.incentivePolicy?.adoptionOnMarginPercent ?? 5}
              onChange={(e) =>
                commit({
                  ...data,
                  settings: {
                    ...data.settings,
                    incentivePolicy: {
                      ...(data.settings.incentivePolicy ??
                        defaultIncentivePolicy()),
                      adoptionOnMarginPercent: Number(e.target.value),
                    },
                  },
                })
              }
            />
          </div>
          <div>
            <Label>용품 마진 %</Label>
            <Input
              type="number"
              value={data.settings.incentivePolicy?.productOnMarginPercent ?? 10}
              onChange={(e) =>
                commit({
                  ...data,
                  settings: {
                    ...data.settings,
                    incentivePolicy: {
                      ...(data.settings.incentivePolicy ??
                        defaultIncentivePolicy()),
                      productOnMarginPercent: Number(e.target.value),
                    },
                  },
                })
              }
            />
          </div>
          <div>
            <Label>안심메디컬 금액 %</Label>
            <Input
              type="number"
              value={
                data.settings.incentivePolicy?.safeMedicalOnAmountPercent ?? 10
              }
              onChange={(e) =>
                commit({
                  ...data,
                  settings: {
                    ...data.settings,
                    incentivePolicy: {
                      ...(data.settings.incentivePolicy ??
                        defaultIncentivePolicy()),
                      safeMedicalOnAmountPercent: Number(e.target.value),
                    },
                  },
                })
              }
            />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="직원 목록" />
        <div className="overflow-x-auto p-2">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>아이디</th>
                <th>이름</th>
                <th>직급</th>
                <th>기본급</th>
                <th>인센티브</th>
                <th>입사일</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {employees.map((e) => (
                <tr key={e.id}>
                  <td>{e.username}</td>
                  <td>{e.name}</td>
                  <td>{e.title}</td>
                  <td>{formatCurrency(e.baseSalary)}</td>
                  <td>{incentiveLabel(e.incentiveType)}</td>
                  <td>{e.hireDate}</td>
                  <td>
                    <Button size="sm" variant="secondary" type="button" onClick={() => { setForm({ ...e }); setModal(true); }}>수정</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-4">
        <CardHeader title={`${year}년 ${month}월 예상 급여·인센티브`} action={
          <div className="flex">
            <select className="rounded border px-2 py-1 text-sm" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[year - 1, year, year + 1].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select className="ml-2 rounded border px-2 py-1 text-sm" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m}월</option>)}
            </select>
          </div>
        } />
        <div className="mt-3 overflow-x-auto">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>직원</th>
                <th>분양건수</th>
                <th>매출</th>
                <th>마진</th>
                <th>건별 인센</th>
                <th>총 인센티브</th>
                <th>수동조정</th>
                <th>예상 총급여</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {employees.filter((e) => e.isActive).map((e) => {
                const stats = employeeMonthStats(data, e.username, year, month);
                const dealInc = employeeAdoptionDealIncentive(
                  data,
                  e.username,
                  year,
                  month,
                );
                const inc = calcTotalEmployeeIncentive(data, e, year, month);
                const adj = adjustmentForMonth(adjustments, e.username, year, month);
                const prorated = proratedBaseSalary(e.baseSalary, year, month);
                const totalGross = prorated + inc + adj;
                return (
                  <tr key={e.username}>
                    <td>
                      <button
                        type="button"
                        className="font-medium text-blue-700 underline-offset-2 hover:underline"
                        onClick={() => setPayrollDetailUsername(e.username)}
                      >
                        {e.name}
                      </button>
                    </td>
                    <td>{stats.adoptionCount}</td>
                    <td>{formatCurrency(stats.totalRevenue)}</td>
                    <td>{formatCurrency(stats.totalMargin)}</td>
                    <td>{formatCurrency(dealInc)}</td>
                    <td>{formatCurrency(inc)}</td>
                    <td>{formatCurrency(adj)}</td>
                    <td className="font-semibold">{formatCurrency(totalGross)}</td>
                    <td>
                      <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        onClick={() => setPayrollDetailUsername(e.username)}
                      >
                        상세
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="text-sm font-semibold">월별 수동 조정 (보너스/차감)</h3>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div>
            <Label>직원</Label>
            <Select value={adjUser} onChange={(e) => setAdjUser(e.target.value)}>
              <option value="">선택</option>
              {employees.map((e) => <option key={e.username} value={e.username}>{e.name}</option>)}
            </Select>
          </div>
          <div>
            <Label>금액 (+/-)</Label>
            <Input type="number" value={adjAmount || ""} onChange={(e) => setAdjAmount(Number(e.target.value))} />
          </div>
          <div>
            <Label>메모</Label>
            <Input value={adjNote} onChange={(e) => setAdjNote(e.target.value)} />
          </div>
          <Button type="button" onClick={saveAdjustment}>반영</Button>
        </div>
      </Card>

      <EmployeePayrollDetailModal
        open={payrollDetailUsername !== null}
        employee={payrollDetailEmployee}
        data={data}
        year={year}
        month={month}
        onClose={() => setPayrollDetailUsername(null)}
      />

      <Modal open={modal} title="직원 정보" onClose={() => setModal(false)} wide>
        {form ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label>아이디</Label><Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></div>
              <div><Label>비밀번호</Label><Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
              <div><Label>이름</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>직급</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div><Label>연락처</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><Label>입사일</Label><Input type="date" value={form.hireDate} onChange={(e) => setForm({ ...form, hireDate: e.target.value })} /></div>
              <div><Label>월 기본급</Label><Input type="number" value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} /></div>
              <div>
                <Label>인센티브 방식</Label>
                <Select value={form.incentiveType} onChange={(e) => setForm({ ...form, incentiveType: e.target.value as IncentiveType })}>
                  <option value="margin_percent">마진/매출 %</option>
                  <option value="per_sale">건당 정액</option>
                  <option value="tiered_revenue">매출 구간별</option>
                </Select>
              </div>
              {form.incentiveType === "margin_percent" ? (
                <div><Label>마진 %</Label><Input type="number" value={form.incentiveConfig.marginPercent ?? 0} onChange={(e) => setForm({ ...form, incentiveConfig: { ...form.incentiveConfig, marginPercent: Number(e.target.value) } })} /></div>
              ) : null}
              {form.incentiveType === "per_sale" ? (
                <div><Label>건당 금액</Label><Input type="number" value={form.incentiveConfig.amountPerSale ?? 0} onChange={(e) => setForm({ ...form, incentiveConfig: { ...form.incentiveConfig, amountPerSale: Number(e.target.value) } })} /></div>
              ) : null}
              <div className="sm:col-span-2 mt-2 text-xs font-medium text-slate-600">
                건별 판매 인센티브 % (비우면 전역 기본값)
              </div>
              <div>
                <Label>분양 마진 %</Label>
                <Input type="number" value={form.incentiveConfig.adoptionIncentivePercent ?? ""} placeholder="기본" onChange={(e) => setForm({ ...form, incentiveConfig: { ...form.incentiveConfig, adoptionIncentivePercent: e.target.value ? Number(e.target.value) : undefined } })} />
              </div>
              <div>
                <Label>용품 마진 %</Label>
                <Input type="number" value={form.incentiveConfig.productIncentivePercent ?? ""} placeholder="기본" onChange={(e) => setForm({ ...form, incentiveConfig: { ...form.incentiveConfig, productIncentivePercent: e.target.value ? Number(e.target.value) : undefined } })} />
              </div>
              <div>
                <Label>안심메디컬 %</Label>
                <Input type="number" value={form.incentiveConfig.safeMedicalIncentivePercent ?? ""} placeholder="기본" onChange={(e) => setForm({ ...form, incentiveConfig: { ...form.incentiveConfig, safeMedicalIncentivePercent: e.target.value ? Number(e.target.value) : undefined } })} />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" type="button" onClick={() => setModal(false)}>취소</Button>
              <Button type="button" onClick={saveEmployee}>저장</Button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

function incentiveLabel(t: IncentiveType): string {
  switch (t) {
    case "margin_percent":
      return "마진/매출 %";
    case "per_sale":
      return "건당 정액";
    case "tiered_revenue":
      return "구간별 %";
    default:
      return t;
  }
}
