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
import {
  CATEGORY_LABELS,
  INCENTIVE_CATEGORY_ORDER,
  MODE_LABELS,
  defaultCategoryRules,
  ensureCategoryRules,
} from "@/lib/incentive-rules";
import { useListPagination } from "@/hooks/useListPagination";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import { newId } from "@/lib/store/storage";
import { SalesPhoneAdmin } from "@/components/phones/SalesPhoneAdmin";
import type {
  CategoryIncentiveMode,
  Employee,
  IncentiveCategoryKey,
  IncentivePolicySettings,
  StaffRole,
} from "@/lib/types";

function EmployeeCategoryIncentiveFields({
  form,
  policy,
  onChange,
}: {
  form: Employee;
  policy: IncentivePolicySettings;
  onChange: (next: Employee) => void;
}) {
  const categories = ensureCategoryRules(form, policy);
  function updateCategory(
    key: IncentiveCategoryKey,
    mode: CategoryIncentiveMode,
    value: number,
  ) {
    onChange({
      ...form,
      incentiveConfig: {
        ...form.incentiveConfig,
        categories: {
          ...categories,
          [key]: { mode, value },
        },
      },
    });
  }
  return (
    <div className="mt-2 space-y-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3 sm:col-span-2">
      <p className="text-xs font-semibold text-slate-700">
        카테고리별 인센티브 (분양·용품·안심메디컬·호텔·파양)
      </p>
      {INCENTIVE_CATEGORY_ORDER.map((key) => {
        const rule = categories[key]!;
        return (
          <div
            key={key}
            className="grid gap-2 border-b border-slate-200/80 pb-3 last:border-0 last:pb-0 sm:grid-cols-[5.75rem_1fr_minmax(0,1fr)] sm:items-center"
          >
            <span className="text-sm font-medium leading-none text-slate-800 sm:py-0">
              {CATEGORY_LABELS[key]}
            </span>
            <Select
              aria-label={`${CATEGORY_LABELS[key]} 방식`}
              value={rule.mode}
              onChange={(e) =>
                updateCategory(
                  key,
                  e.target.value as CategoryIncentiveMode,
                  rule.value,
                )
              }
            >
              {(
                Object.entries(MODE_LABELS) as [
                  CategoryIncentiveMode,
                  string,
                ][]
              ).map(([mode, label]) => (
                <option key={mode} value={mode}>
                  {label}
                </option>
              ))}
            </Select>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                aria-label={
                  rule.mode === "per_unit"
                    ? `${CATEGORY_LABELS[key]} 금액`
                    : `${CATEGORY_LABELS[key]} 비율`
                }
                className="min-w-0 flex-1"
                value={rule.value}
                onChange={(e) =>
                  updateCategory(key, rule.mode, Number(e.target.value))
                }
              />
              <span className="w-6 shrink-0 text-right text-xs font-medium text-slate-500">
                {rule.mode === "per_unit" ? "원" : "%"}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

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
  const [employeeFilter, setEmployeeFilter] = useState<
    "active" | "left" | "all"
  >("active");

  const payrollDetailEmployee = useMemo(() => {
    if (!payrollDetailUsername || !data) return null;
    return (
      data.employees.find((e) => e.username === payrollDetailUsername) ?? null
    );
  }, [data, payrollDetailUsername]);

  const employees = useMemo(
    () => (Array.isArray(data?.employees) ? data.employees : []),
    [data],
  );
  const activeEmployees = useMemo(
    () => employees.filter((e) => e.isActive),
    [employees],
  );
  const filteredEmployees = useMemo(() => {
    if (employeeFilter === "active") {
      return employees.filter((e) => e.isActive);
    }
    if (employeeFilter === "left") {
      return employees.filter((e) => !e.isActive);
    }
    return employees;
  }, [employees, employeeFilter]);

  const employeeListPagination = useListPagination(filteredEmployees);
  const payrollListPagination = useListPagination(activeEmployees);

  function openNew() {
    if (!data) return;
    const policy =
      data.settings.incentivePolicy ?? defaultIncentivePolicy();
    setForm({
      id: newId(),
      username: "",
      password: "",
      role: "employee",
      name: "",
      title: "",
      phone: "",
      hireDate: new Date().toISOString().slice(0, 10),
      leftDate: null,
      baseSalary: 2_000_000,
      incentiveType: "margin_percent",
      incentiveConfig: { categories: defaultCategoryRules(policy) },
      isActive: true,
      canWrite: true,
    });
    setModal(true);
  }

  function persistEmployees(next: Employee[]) {
    if (!data) return;
    commit({ ...data, employees: next });
  }

  function terminateEmployee(target: Employee) {
    if (!data) return;
    const today = new Date().toISOString().slice(0, 10);
    if (
      !window.confirm(
        `「${target.name}」 직원을 퇴사 처리할까요?\n로그인·담당 선택 목록에서 제외되며, 급여 이력 조회는 유지됩니다.`,
      )
    ) {
      return;
    }
    const next = data.employees.map((e) =>
      e.id === target.id
        ? { ...e, isActive: false, leftDate: e.leftDate ?? today }
        : e,
    );
    persistEmployees(next);
    if (form?.id === target.id) {
      setForm({
        ...target,
        isActive: false,
        leftDate: target.leftDate ?? today,
      });
    }
  }

  function rehireEmployee(target: Employee) {
    if (!data) return;
    if (
      !window.confirm(
        `「${target.name}」 직원을 재직(복직) 처리할까요?`,
      )
    ) {
      return;
    }
    const next = data.employees.map((e) =>
      e.id === target.id ? { ...e, isActive: true, leftDate: null } : e,
    );
    persistEmployees(next);
    if (form?.id === target.id) {
      setForm({ ...target, isActive: true, leftDate: null });
    }
  }

  function deleteEmployee(target: Employee) {
    if (!data) return;
    if (
      !window.confirm(
        `「${target.name}」(${target.username}) 을(를) 완전히 삭제합니다.\n되돌릴 수 없습니다. 계속할까요?`,
      )
    ) {
      return;
    }
    const fallbackOwner =
      data.employees.find((e) => e.isActive && e.id !== target.id)?.username ??
      "";
    commit({
      ...data,
      employees: data.employees.filter((e) => e.id !== target.id),
      salesPhones: data.salesPhones.map((p) =>
        p.ownerUsername === target.username
          ? { ...p, ownerUsername: fallbackOwner }
          : p,
      ),
    });
    if (form?.id === target.id) {
      setModal(false);
      setForm(null);
    }
  }

  function saveEmployee() {
    if (!data || !form) return;
    const list = [...(Array.isArray(data.employees) ? data.employees : [])];
    const idx = list.findIndex((e) => e.id === form.id);
    const normalized = {
      ...form,
      id: form.username || form.id,
      canWrite: form.role === "manager" ? true : form.canWrite,
      leftDate: form.isActive ? null : form.leftDate,
    };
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

  const adjustments = Array.isArray(data.adjustments) ? data.adjustments : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="page-heading">직원 및 급여·인센티브 설정</h1>
        <p className="text-xs text-slate-500 sm:max-w-md sm:text-right">
          역할·작성권한 변경은 재로그인 후 메뉴에 반영됩니다.
        </p>
        <Button type="button" onClick={openNew}>직원 추가</Button>
      </div>

      <SalesPhoneAdmin />

      <Card className="p-4">
        <h3 className="text-sm font-semibold">판매 인센티브 기본 요율 (전 직원)</h3>
        <p className="mt-1 text-xs text-slate-500">
          분양·용품·안심메디컬 — 직원별 개별 설정 시 아래보다 우선 적용됩니다.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
            <Label>용품 매출 %</Label>
            <Input
              type="number"
              value={
                data.settings.incentivePolicy?.productOnRevenuePercent ?? 0
              }
              onChange={(e) =>
                commit({
                  ...data,
                  settings: {
                    ...data.settings,
                    incentivePolicy: {
                      ...(data.settings.incentivePolicy ??
                        defaultIncentivePolicy()),
                      productOnRevenuePercent: Number(e.target.value),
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

      <Card className="overflow-hidden">
        <CardHeader
          title="직원 목록"
          action={
            <Select
              className="w-36 text-sm"
              value={employeeFilter}
              onChange={(e) =>
                setEmployeeFilter(e.target.value as typeof employeeFilter)
              }
            >
              <option value="active">재직 중</option>
              <option value="left">퇴사자</option>
              <option value="all">전체</option>
            </Select>
          }
        />
        <div className="overflow-x-auto">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>상태</th>
                <th>아이디</th>
                <th>이름</th>
                <th>역할</th>
                <th>편집</th>
                <th>직급</th>
                <th>기본급</th>
                <th>인센티브</th>
                <th>입사일</th>
                <th>퇴사일</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {employeeListPagination.pagedItems.map((e) => (
                <tr
                  key={e.id}
                  className={e.isActive ? undefined : "bg-slate-50/80"}
                >
                  <td>
                    <span
                      className={
                        e.isActive
                          ? "text-xs font-medium text-emerald-700"
                          : "text-xs font-medium text-slate-500"
                      }
                    >
                      {e.isActive ? "재직" : "퇴사"}
                    </span>
                  </td>
                  <td>{e.username}</td>
                  <td>{e.name}</td>
                  <td>{e.role === "manager" ? "매니저" : "직원"}</td>
                  <td>
                    {e.role === "manager"
                      ? "전체"
                      : e.canWrite
                        ? "허용"
                        : "조회만"}
                  </td>
                  <td>{e.title}</td>
                  <td>{formatCurrency(e.baseSalary)}</td>
                  <td className="text-xs text-slate-600">카테고리별</td>
                  <td>{e.hireDate}</td>
                  <td>{e.leftDate ?? "—"}</td>
                  <td className="whitespace-nowrap">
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
                    {e.isActive ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        type="button"
                        className="ml-1 text-amber-800"
                        onClick={() => terminateEmployee(e)}
                      >
                        퇴사
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        type="button"
                        className="ml-1 text-emerald-800"
                        onClick={() => rehireEmployee(e)}
                      >
                        복직
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      type="button"
                      className="ml-1 text-red-600"
                      onClick={() => deleteEmployee(e)}
                    >
                      삭제
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ListPaginationBar pagination={employeeListPagination} />
      </Card>

      <Card className="overflow-hidden p-4">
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
              {payrollListPagination.pagedItems.map((e) => {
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
        <ListPaginationBar pagination={payrollListPagination} />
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
              <div>
                <Label>시스템 역할</Label>
                <Select
                  value={form.role}
                  onChange={(e) => {
                    const role = e.target.value as StaffRole;
                    setForm({
                      ...form,
                      role,
                      canWrite: role === "manager" ? true : form.canWrite,
                    });
                  }}
                >
                  <option value="employee">일반 직원</option>
                  <option value="manager">매니저 (업무 전체 편집)</option>
                </Select>
                <p className="mt-1 text-xs text-slate-500">
                  매니저는 급여·세무·고정비·이력 복구는 제외하고 업무 데이터를
                  편집합니다.
                </p>
              </div>
              {form.role === "employee" ? (
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={form.canWrite}
                      onChange={(e) =>
                        setForm({ ...form, canWrite: e.target.checked })
                      }
                    />
                    분양·호텔·재고·파양 작성·수정 허용
                  </label>
                  <p className="mt-1 text-xs text-slate-500">
                    해제 시 해당 메뉴는 조회만 가능합니다.
                  </p>
                </div>
              ) : null}
              <div><Label>이름</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>직급</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div><Label>연락처</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><Label>입사일</Label><Input type="date" value={form.hireDate} onChange={(e) => setForm({ ...form, hireDate: e.target.value })} /></div>
              <div>
                <Label>재직 상태</Label>
                <Select
                  value={form.isActive ? "active" : "left"}
                  onChange={(e) => {
                    const active = e.target.value === "active";
                    const today = new Date().toISOString().slice(0, 10);
                    setForm({
                      ...form,
                      isActive: active,
                      leftDate: active ? null : form.leftDate ?? today,
                    });
                  }}
                >
                  <option value="active">재직</option>
                  <option value="left">퇴사</option>
                </Select>
              </div>
              {!form.isActive ? (
                <div>
                  <Label>퇴사일</Label>
                  <Input
                    type="date"
                    value={form.leftDate ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        leftDate: e.target.value || null,
                      })
                    }
                  />
                </div>
              ) : null}
              <div><Label>월 기본급</Label><Input type="number" value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} /></div>
              <EmployeeCategoryIncentiveFields
                form={form}
                policy={
                  data.settings.incentivePolicy ?? defaultIncentivePolicy()
                }
                onChange={setForm}
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {form.isActive ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => terminateEmployee(form)}
                  >
                    퇴사 처리
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => rehireEmployee(form)}
                  >
                    복직 처리
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  className="text-red-600"
                  onClick={() => deleteEmployee(form)}
                >
                  직원 삭제
                </Button>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" type="button" onClick={() => setModal(false)}>취소</Button>
                <Button type="button" onClick={saveEmployee}>저장</Button>
              </div>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

