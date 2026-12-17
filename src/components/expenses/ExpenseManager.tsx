"use client";

import { useMemo, useState } from "react";
import { PageToolbar } from "@/components/PageToolbar";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import { useListPagination } from "@/hooks/useListPagination";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import { isInMonth, monthDashboardTotals } from "@/lib/calculations";
import { exportToCsv, exportToXlsx } from "@/lib/export";
import {
  fixedExpenseAppliesToMonth,
  fixedExpensesForMonth,
} from "@/lib/fixed-expenses";
import { formatCurrency, formatDate } from "@/lib/format";
import { newId } from "@/lib/store/storage";
import { useSession } from "@/components/layout/AppShell";
import {
  canEditFixedExpenses,
  canEditVariableExpenses,
} from "@/lib/permissions";
import type {
  ExpenseCategory,
  ExpenseRecord,
  FixedExpenseRecord,
} from "@/lib/types";

const CATEGORIES: ExpenseCategory[] = [
  "사료/간식",
  "패드/용품",
  "동물병원비",
  "광고/마케팅비",
  "임대료/관리비",
  "공과금",
  "기타",
];

const blank = (): ExpenseRecord => ({
  id: "",
  expenseDate: new Date().toISOString().slice(0, 10),
  category: "기타",
  description: "",
  amount: 0,
  paymentType: "",
  notes: "",
});

const blankFixed = (): FixedExpenseRecord => ({
  id: "",
  category: "임대료/관리비",
  description: "",
  monthlyAmount: 0,
  effectiveFrom: new Date().toISOString().slice(0, 10),
  effectiveTo: null,
  isActive: true,
  notes: "",
});

export function ExpenseManager() {
  const user = useSession();
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [fixedModal, setFixedModal] = useState(false);
  const [form, setForm] = useState<ExpenseRecord>(blank);
  const [fixedForm, setFixedForm] = useState<FixedExpenseRecord>(blankFixed);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.expenses.filter((e) => {
      if (!isInMonth(e.expenseDate, year, month)) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.category.includes(q)
      );
    });
  }, [data, year, month, search]);

  const fixedRows = useMemo(() => {
    if (!data) return [];
    return fixedExpensesForMonth(data.fixedExpenses ?? [], year, month);
  }, [data, year, month]);

  const fixedMonthTotal = fixedRows.reduce((s, e) => s + e.monthlyAmount, 0);
  const variableMonthTotal = rows.reduce((s, e) => s + e.amount, 0);

  const dashboardSlice = useMemo(() => {
    if (!data) return null;
    return monthDashboardTotals(data, year, month);
  }, [data, year, month]);

  function save() {
    if (!data) return;
    const next = { ...form };
    if (!next.id) next.id = newId();
    const list = [...data.expenses];
    const idx = list.findIndex((e) => e.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, expenses: list });
    setModal(false);
  }

  function saveFixed() {
    if (!data || !canEditFixedExpenses(user)) return;
    const next = { ...fixedForm };
    if (!next.id) next.id = newId();
    const list = [...(data.fixedExpenses ?? [])];
    const idx = list.findIndex((e) => e.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, fixedExpenses: list });
    setFixedModal(false);
  }

  function remove(id: string) {
    if (!data || !canEditVariableExpenses(user)) return;
    if (!confirm("삭제?")) return;
    commit({ ...data, expenses: data.expenses.filter((e) => e.id !== id) });
  }

  function removeFixed(id: string) {
    if (!data || !canEditFixedExpenses(user)) return;
    if (!confirm("고정비 항목을 삭제하시겠습니까?")) return;
    commit({
      ...data,
      fixedExpenses: (data.fixedExpenses ?? []).filter((e) => e.id !== id),
    });
  }

  const exportRows = rows.map((e) => ({
    구분: "일반",
    날짜: e.expenseDate,
    카테고리: e.category,
    내역: e.description,
    금액: e.amount,
    결제: e.paymentType,
    비고: e.notes,
  }));

  const exportFixedRows = fixedRows.map((e) => ({
    구분: "고정비",
    날짜: `${year}-${String(month).padStart(2, "0")} (월정액)`,
    카테고리: e.category,
    내역: e.description,
    금액: e.monthlyAmount,
    결제: "",
    비고: e.notes,
  }));

  const allFixedTemplates = useMemo(
    () => data?.fixedExpenses ?? [],
    [data],
  );
  const variablePagination = useListPagination(rows);
  const fixedMonthPagination = useListPagination(fixedRows);
  const fixedAllPagination = useListPagination(allFixedTemplates);

  if (!user) return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  if (!ready || !data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  const canEditVariable = canEditVariableExpenses(user);
  const canEditFixed = canEditFixedExpenses(user);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="page-heading">비용 및 지출 관리</h1>
        <p className="text-sm text-slate-600">
          {year}년 {month}월 지출 합계:{" "}
          <span className="font-semibold text-slate-900">
            {formatCurrency(dashboardSlice?.totalExpenses ?? 0)}
          </span>
          <span className="ml-2 text-xs text-slate-500">
            (일반 {formatCurrency(variableMonthTotal)} + 고정비{" "}
            {formatCurrency(fixedMonthTotal)})
          </span>
        </p>
      </div>

      <PageToolbar
        year={year}
        month={month}
        onMonthChange={(y, m) => {
          setYear(y);
          setMonth(m);
        }}
        search={search}
        onSearchChange={setSearch}
        onAdd={
          canEditVariable
            ? () => {
                setForm({ ...blank(), id: newId() });
                setModal(true);
              }
            : undefined
        }
        onExportCsv={() =>
          exportToCsv("expenses.csv", [...exportRows, ...exportFixedRows])
        }
        onExportXlsx={() =>
          void exportToXlsx("expenses.xlsx", [
            ...exportRows,
            ...exportFixedRows,
          ])
        }
      />

      <Card className="overflow-hidden">
        <CardHeader title={`${year}년 ${month}월 일반 지출`} />
        <div className="overflow-x-auto p-2">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>날짜</th>
                <th>카테고리</th>
                <th>내역</th>
                <th>금액</th>
                <th>결제</th>
                {canEditVariable ? <th></th> : null}
              </tr>
            </thead>
            <tbody>
              {variablePagination.pagedItems.map((e) => (
                <tr key={e.id}>
                  <td>{formatDate(e.expenseDate)}</td>
                  <td>{e.category}</td>
                  <td>{e.description}</td>
                  <td>{formatCurrency(e.amount)}</td>
                  <td>{e.paymentType}</td>
                  {canEditVariable ? (
                    <td>
                      <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        onClick={() => {
                          setForm({ ...e });
                          setModal(true);
                        }}
                      >
                        수정
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ml-1 text-red-600"
                        type="button"
                        onClick={() => remove(e.id)}
                      >
                        삭제
                      </Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ListPaginationBar pagination={variablePagination} />
      </Card>

      <Card className="overflow-hidden border-l-4 border-l-violet-500">
        <CardHeader
          title="고정비 (매월 자동 반영)"
          action={
            canEditFixed ? (
              <Button
                size="sm"
                type="button"
                onClick={() => {
                  setFixedForm({ ...blankFixed(), id: newId() });
                  setFixedModal(true);
                }}
              >
                고정비 등록
              </Button>
            ) : null
          }
        />
        <p className="px-4 pb-2 text-xs text-slate-500">
          등록한 항목은 해당 월마다 자동으로 운영비·영업이익에 포함됩니다. 아래
          「이번 달 반영」은 선택한 연·월 기준입니다.
        </p>
        <div className="overflow-x-auto px-2 pb-4">
          <p className="mb-2 text-sm font-medium text-slate-700">
            이번 달 반영 ({fixedRows.length}건) —{" "}
            {formatCurrency(fixedMonthTotal)}
          </p>
          <table className="data-table mb-6 min-w-full">
            <thead>
              <tr>
                <th>카테고리</th>
                <th>내역</th>
                <th>월 금액</th>
                <th>비고</th>
              </tr>
            </thead>
            <tbody>
              {fixedRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center text-slate-500">
                    이번 달에 반영되는 고정비가 없습니다.
                  </td>
                </tr>
              ) : (
                fixedMonthPagination.pagedItems.map((e) => (
                  <tr key={e.id} className="bg-violet-50/50">
                    <td>{e.category}</td>
                    <td>{e.description}</td>
                    <td>{formatCurrency(e.monthlyAmount)}</td>
                    <td>{e.notes || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <ListPaginationBar pagination={fixedMonthPagination} className="mb-4 rounded-lg" />

          <p className="mb-2 text-sm font-medium text-slate-700">
            등록된 고정비 전체 ({allFixedTemplates.length}건)
          </p>
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>상태</th>
                <th>카테고리</th>
                <th>내역</th>
                <th>월 금액</th>
                <th>시작</th>
                <th>종료</th>
                <th>이번 달</th>
                {canEditFixed ? <th></th> : null}
              </tr>
            </thead>
            <tbody>
              {fixedAllPagination.pagedItems.map((e) => {
                const applies = fixedExpenseAppliesToMonth(e, year, month);
                return (
                  <tr key={e.id}>
                    <td>{e.isActive ? "사용" : "중지"}</td>
                    <td>{e.category}</td>
                    <td>{e.description}</td>
                    <td>{formatCurrency(e.monthlyAmount)}</td>
                    <td>{formatDate(e.effectiveFrom)}</td>
                    <td>
                      {e.effectiveTo ? formatDate(e.effectiveTo) : "-"}
                    </td>
                    <td>{applies ? "반영" : "-"}</td>
                    {canEditFixed ? (
                      <td>
                        <Button
                          size="sm"
                          variant="secondary"
                          type="button"
                          onClick={() => {
                            setFixedForm({ ...e });
                            setFixedModal(true);
                          }}
                        >
                          수정
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="ml-1 text-red-600"
                          type="button"
                          onClick={() => removeFixed(e.id)}
                        >
                          삭제
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ListPaginationBar pagination={fixedAllPagination} />
        </div>
      </Card>

      {canEditVariable || canEditFixed ? (
        <>
          {canEditVariable ? (
          <Modal open={modal} title="지출 등록" onClose={() => setModal(false)}>
            <div className="space-y-3">
              <div>
                <Label>날짜</Label>
                <Input
                  type="date"
                  value={form.expenseDate}
                  onChange={(ev) =>
                    setForm({ ...form, expenseDate: ev.target.value })
                  }
                />
              </div>
              <div>
                <Label>카테고리</Label>
                <Select
                  value={form.category}
                  onChange={(ev) =>
                    setForm({
                      ...form,
                      category: ev.target.value as ExpenseCategory,
                    })
                  }
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>내역</Label>
                <Input
                  value={form.description}
                  onChange={(ev) =>
                    setForm({ ...form, description: ev.target.value })
                  }
                />
              </div>
              <div>
                <Label>금액</Label>
                <Input
                  type="number"
                  value={form.amount || ""}
                  onChange={(ev) =>
                    setForm({ ...form, amount: Number(ev.target.value) })
                  }
                />
              </div>
              <div>
                <Label>결제방식</Label>
                <Input
                  value={form.paymentType}
                  onChange={(ev) =>
                    setForm({ ...form, paymentType: ev.target.value })
                  }
                  placeholder="세금계산서/카드/현금"
                />
              </div>
              <div>
                <Label>비고</Label>
                <Textarea
                  value={form.notes}
                  onChange={(ev) =>
                    setForm({ ...form, notes: ev.target.value })
                  }
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setModal(false)}
              >
                취소
              </Button>
              <Button type="button" onClick={save}>
                저장
              </Button>
            </div>
          </Modal>
          ) : null}

          {canEditFixed ? (
          <Modal
            open={fixedModal}
            title="고정비 등록"
            onClose={() => setFixedModal(false)}
          >
            <div className="space-y-3">
              <div>
                <Label>카테고리</Label>
                <Select
                  value={fixedForm.category}
                  onChange={(ev) =>
                    setFixedForm({
                      ...fixedForm,
                      category: ev.target.value as ExpenseCategory,
                    })
                  }
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>내역 (예: 사무실 임대료)</Label>
                <Input
                  value={fixedForm.description}
                  onChange={(ev) =>
                    setFixedForm({
                      ...fixedForm,
                      description: ev.target.value,
                    })
                  }
                />
              </div>
              <div>
                <Label>매월 금액</Label>
                <Input
                  type="number"
                  value={fixedForm.monthlyAmount || ""}
                  onChange={(ev) =>
                    setFixedForm({
                      ...fixedForm,
                      monthlyAmount: Number(ev.target.value),
                    })
                  }
                />
              </div>
              <div>
                <Label>적용 시작일</Label>
                <Input
                  type="date"
                  value={fixedForm.effectiveFrom}
                  onChange={(ev) =>
                    setFixedForm({
                      ...fixedForm,
                      effectiveFrom: ev.target.value,
                    })
                  }
                />
              </div>
              <div>
                <Label>적용 종료일 (선택)</Label>
                <Input
                  type="date"
                  value={fixedForm.effectiveTo ?? ""}
                  onChange={(ev) =>
                    setFixedForm({
                      ...fixedForm,
                      effectiveTo: ev.target.value || null,
                    })
                  }
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={fixedForm.isActive}
                  onChange={(ev) =>
                    setFixedForm({
                      ...fixedForm,
                      isActive: ev.target.checked,
                    })
                  }
                />
                사용 중 (체크 해제 시 집계에서 제외)
              </label>
              <div>
                <Label>비고</Label>
                <Textarea
                  value={fixedForm.notes}
                  onChange={(ev) =>
                    setFixedForm({ ...fixedForm, notes: ev.target.value })
                  }
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setFixedModal(false)}
              >
                취소
              </Button>
              <Button type="button" onClick={saveFixed}>
                저장
              </Button>
            </div>
          </Modal>
          ) : null}
        </>
      ) : null}
      {!canEditVariable && !canEditFixed ? (
        <p className="text-sm text-slate-500">
          이 화면은 마스터·매니저만 접근할 수 있습니다.
        </p>
      ) : null}
      {canEditVariable && !canEditFixed ? (
        <p className="text-sm text-slate-500">
          고정비 등록·수정은 마스터 관리자만 가능합니다.
        </p>
      ) : null}
    </div>
  );
}