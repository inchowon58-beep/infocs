"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PageToolbar } from "@/components/PageToolbar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import { useListPagination } from "@/hooks/useListPagination";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import { MobileRecordCard } from "@/components/ui/MobileRecordCard";
import { calcSurrenderNet, isInMonth } from "@/lib/calculations";
import { exportToCsv, exportToXlsx } from "@/lib/export";
import { formatCurrency, formatDate, speciesLabel } from "@/lib/format";
import { employeeDisplayName } from "@/lib/staff";
import {
  SURRENDER_STATUSES,
  normalizeSurrenderStatus,
} from "@/lib/surrender-status";
import { newId } from "@/lib/store/storage";
import { useSession, useStaffProfile } from "@/components/layout/AppShell";
import {
  canManageAllRecords,
  canWriteOperational,
} from "@/lib/permissions";
import { MICROCHIP_OPTIONS } from "@/lib/microchip";
import { PageMonthSummary } from "@/components/ui/PageMonthSummary";
import { surrenderMonthSummary } from "@/lib/page-month-summary";
import type { MicrochipKind, Species, SurrenderRecord } from "@/lib/types";

const blank = (): SurrenderRecord => ({
  id: "",
  intakeDate: new Date().toISOString().slice(0, 10),
  petName: "",
  species: "dog",
  breed: "",
  gender: "",
  age: "",
  prevGuardianName: "",
  prevGuardianPhone: "",
  prevGuardianAddress: "",
  reason: "",
  healthStatus: "",
  managementFee: 0,
  extraCost: 0,
  staffUsername: null,
  status: "보호중",
  notes: "",
  animalRegNo: "",
  microchipKind: "",
});

export function SurrenderManager() {
  const user = useSession();
  const staff = useStaffProfile();
  const userRole = user?.role;
  const userName = user?.username ?? "";
  const canWrite = canWriteOperational(user, staff);
  const canManage = canManageAllRecords(user);
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<SurrenderRecord>(blank);
  const employees = data?.employees.filter((e) => e.isActive) ?? [];
  const net = calcSurrenderNet(form.managementFee, form.extraCost);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.surrenders.filter((s) => {
      if (!isInMonth(s.intakeDate, year, month)) return false;
      if (userRole === "employee" && s.staffUsername !== userName) return false;
      if (!q) return true;
      return (
        s.petName.toLowerCase().includes(q) ||
        s.breed.toLowerCase().includes(q) ||
        s.prevGuardianName.toLowerCase().includes(q)
      );
    });
  }, [data, year, month, search, userRole, userName]);

  const monthSummary = useMemo(() => {
    if (!data) return null;
    return surrenderMonthSummary(data, year, month, userRole, userName);
  }, [data, year, month, userRole, userName]);

  const listPagination = useListPagination(rows);

  function openNew() {
    setForm({
      ...blank(),
      id: newId(),
      staffUsername: userRole === "employee" ? userName : null,
    });
    setModal(true);
  }

  function openEdit(row: SurrenderRecord) {
    setForm({ ...row });
    setModal(true);
  }

  function save() {
    if (!data || !canWrite) return;
    const next = { ...form };
    if (!next.id) next.id = newId();
    const list = [...data.surrenders];
    const idx = list.findIndex((s) => s.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, surrenders: list });
    setModal(false);
  }

  function remove(id: string) {
    if (!data || !canManage) return;
    if (!confirm("삭제?")) return;
    commit({ ...data, surrenders: data.surrenders.filter((s) => s.id !== id) });
  }

  const exportRows = rows.map((s) => ({
    접수일: s.intakeDate,
    이름: s.petName,
    구분: speciesLabel(s.species),
    관리비: s.managementFee,
    추가원가: s.extraCost,
    순수익: calcSurrenderNet(s.managementFee, s.extraCost),
    상태: s.status,
    담당: employeeDisplayName(data, s.staffUsername),
  }));

  if (!user) return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  if (!ready || !data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="page-heading">파양 관리</h1>
        <Link href="/surrender/in-care">
          <Button type="button" variant="secondary" size="sm" className="w-full sm:w-auto">
            보유중 목록보기
            {monthSummary
              ? ` (${monthSummary.inCareCount.toLocaleString("ko-KR")}마리)`
              : ""}
          </Button>
        </Link>
      </div>
      {!canWrite ? (
        <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          작성·수정 권한이 없습니다. 조회만 가능합니다.
        </p>
      ) : null}
      <PageToolbar
        year={year}
        month={month}
        onMonthChange={(y, m) => { setYear(y); setMonth(m); }}
        search={search}
        onSearchChange={setSearch}
        onAdd={canWrite ? openNew : undefined}
        onExportCsv={() => exportToCsv("surrenders.csv", exportRows)}
        onExportXlsx={() => void exportToXlsx("surrenders.xlsx", exportRows)}
      />

      {monthSummary ? (
        <PageMonthSummary
          year={year}
          month={month}
          items={[
            {
              label: "현재 보유",
              value: `${monthSummary.inCareCount.toLocaleString("ko-KR")}마리`,
            },
            {
              label: "해당월 매출",
              value: formatCurrency(monthSummary.monthRevenue),
              emphasize: true,
            },
          ]}
        />
      ) : null}

      <div className="space-y-3 md:hidden">
        {listPagination.pagedItems.map((s) => (
          <MobileRecordCard
            key={s.id}
            title={s.petName}
            subtitle={`${s.breed} · ${speciesLabel(s.species)}`}
            onClick={() => openEdit(s)}
            badge={
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {normalizeSurrenderStatus(s.status)}
              </span>
            }
            meta={[
              { label: "접수일", value: formatDate(s.intakeDate) },
              { label: "관리비", value: formatCurrency(s.managementFee) },
              {
                label: "순수익",
                value: formatCurrency(
                  calcSurrenderNet(s.managementFee, s.extraCost),
                ),
              },
              {
                label: "담당",
                value: employeeDisplayName(data, s.staffUsername),
              },
            ]}
            actions={
              canManage ? (
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  className="text-red-600"
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(s.id);
                  }}
                >
                  삭제
                </Button>
              ) : undefined
            }
          />
        ))}
        <ListPaginationBar pagination={listPagination} />
      </div>
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>접수일</th>
                <th>이름</th>
                <th>품종</th>
                <th>성별</th>
                <th>동물등록</th>
                <th>칩</th>
                <th>관리비</th>
                <th>순수익</th>
                <th>상태</th>
                <th>담당</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {listPagination.pagedItems.map((s) => (
                <tr key={s.id}>
                  <td>{formatDate(s.intakeDate)}</td>
                  <td>{s.petName}</td>
                  <td>{s.breed}</td>
                  <td>{s.gender || "-"}</td>
                  <td className="text-xs">{s.animalRegNo || "—"}</td>
                  <td className="text-xs">
                    {s.microchipKind === "external"
                      ? "외장"
                      : s.microchipKind === "internal"
                        ? "내장"
                        : "—"}
                  </td>
                  <td>{formatCurrency(s.managementFee)}</td>
                  <td>{formatCurrency(calcSurrenderNet(s.managementFee, s.extraCost))}</td>
                  <td>{normalizeSurrenderStatus(s.status)}</td>
                  <td>{employeeDisplayName(data, s.staffUsername)}</td>
                  <td>
                    {canWrite ? (
                    <Button size="sm" variant="secondary" type="button" onClick={() => openEdit(s)}>수정</Button>
                    ) : null}
                    {canManage ? (
                      <Button size="sm" variant="ghost" className="ml-1 text-red-600" type="button" onClick={() => remove(s.id)}>삭제</Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ListPaginationBar pagination={listPagination} />
      </Card>
      <Modal open={modal} title="파양 접수" onClose={() => setModal(false)} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label>접수일</Label><Input type="date" value={form.intakeDate} onChange={(e) => setForm({ ...form, intakeDate: e.target.value })} /></div>
          <div><Label>반려동물 이름</Label><Input value={form.petName} onChange={(e) => setForm({ ...form, petName: e.target.value })} /></div>
          <div><Label>구분</Label><Select value={form.species} onChange={(e) => setForm({ ...form, species: e.target.value as Species })}><option value="dog">강아지</option><option value="cat">고양이</option></Select></div>
          <div><Label>품종</Label><Input value={form.breed} onChange={(e) => setForm({ ...form, breed: e.target.value })} /></div>
          <div><Label>성별</Label><Input value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} /></div>
          <div><Label>나이</Label><Input value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} /></div>
          <div><Label>동물등록번호</Label><Input value={form.animalRegNo} onChange={(e) => setForm({ ...form, animalRegNo: e.target.value })} placeholder="등록번호 입력" /></div>
          <div>
            <Label>칩 구분</Label>
            <Select
              value={form.microchipKind}
              onChange={(e) =>
                setForm({
                  ...form,
                  microchipKind: e.target.value as MicrochipKind,
                })
              }
            >
              {MICROCHIP_OPTIONS.map((o) => (
                <option key={o.value || "none"} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
          <div><Label>기존 보호자</Label><Input value={form.prevGuardianName} onChange={(e) => setForm({ ...form, prevGuardianName: e.target.value })} /></div>
          <div><Label>연락처</Label><Input value={form.prevGuardianPhone} onChange={(e) => setForm({ ...form, prevGuardianPhone: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>주소</Label><Input value={form.prevGuardianAddress} onChange={(e) => setForm({ ...form, prevGuardianAddress: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>파양 사유</Label><Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>건강·접종</Label><Textarea value={form.healthStatus} onChange={(e) => setForm({ ...form, healthStatus: e.target.value })} /></div>
          <div><Label>파양 관리비</Label><Input type="number" value={form.managementFee || ""} onChange={(e) => setForm({ ...form, managementFee: Number(e.target.value) })} /></div>
          <div><Label>추가 원가</Label><Input type="number" value={form.extraCost || ""} onChange={(e) => setForm({ ...form, extraCost: Number(e.target.value) })} /></div>
          <div className="sm:col-span-2 text-sm">순수익: {formatCurrency(net)}</div>
          <div><Label>담당</Label><Select value={form.staffUsername ?? ""} onChange={(e) => setForm({ ...form, staffUsername: e.target.value || null })} disabled={!canManage}>{employees.map((e) => <option key={e.username} value={e.username}>{e.name}</option>)}</Select></div>
          <div>
            <Label>상태</Label>
            <Select
              value={normalizeSurrenderStatus(form.status)}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {SURRENDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2"><Label>비고</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={() => setModal(false)}>취소</Button>
          <Button type="button" onClick={save}>저장</Button>
        </div>
      </Modal>
    </div>
  );
}