"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import { useListPagination } from "@/hooks/useListPagination";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import { isInMonth } from "@/lib/calculations";
import { exportToCsv, exportToXlsx } from "@/lib/export";
import { formatCurrency, formatDate, speciesLabel } from "@/lib/format";
import { employeeDisplayName } from "@/lib/staff";
import {
  SURRENDER_STATUSES,
  isSurrenderInCare,
  normalizeSurrenderStatus,
} from "@/lib/surrender-status";
import { newId } from "@/lib/store/storage";
import { useSession, useStaffProfile } from "@/components/layout/AppShell";
import {
  canManageAllRecords,
  canWriteOperational,
} from "@/lib/permissions";
import type { Species, SurrenderRecord } from "@/lib/types";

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

export function InventorySurrenderStock({
  view = "full",
}: {
  /** 파양관리에서 보호중만 보는 전용 목록 */
  view?: "full" | "inCare";
}) {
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
  const [listMode, setListMode] = useState<"active" | "month" | "all">(
    "active",
  );
  const inCareOnly = view === "inCare";

  const employees = data?.employees.filter((e) => e.isActive) ?? [];

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.surrenders.filter((s) => {
      if (userRole === "employee" && s.staffUsername !== userName) return false;
      if (inCareOnly) {
        if (!isSurrenderInCare(s.status)) return false;
      } else {
        if (listMode === "active" && !isSurrenderInCare(s.status)) return false;
        if (listMode === "month" && !isInMonth(s.intakeDate, year, month)) {
          return false;
        }
      }
      if (!q) return true;
      return (
        s.petName.toLowerCase().includes(q) ||
        s.breed.toLowerCase().includes(q) ||
        s.prevGuardianName.toLowerCase().includes(q)
      );
    });
  }, [data, inCareOnly, listMode, year, month, search, userRole, userName]);

  const listPagination = useListPagination(rows);

  function openNew() {
    setForm({
      ...blank(),
      id: newId(),
      staffUsername: userRole === "employee" ? userName : null,
    });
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
    if (!confirm("삭제하시겠습니까?")) return;
    commit({ ...data, surrenders: data.surrenders.filter((s) => s.id !== id) });
  }

  const exportRows = rows.map((s) => ({
    접수일: s.intakeDate,
    이름: s.petName,
    구분: speciesLabel(s.species),
    품종: s.breed,
    상태: s.status,
    보호자: s.prevGuardianName,
    관리비: s.managementFee,
  }));

  if (!user) return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  if (!ready || !data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  const activeCount = data.surrenders.filter(
    (s) =>
      isSurrenderInCare(s.status) &&
      (userRole !== "employee" || s.staffUsername === userName),
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={inCareOnly ? "/surrender" : "/inventory"}
          className="inline-flex items-center text-sm text-slate-600 hover:text-slate-900"
        >
          <ChevronLeft className="mr-0.5 h-4 w-4" />
          {inCareOnly ? "파양 관리" : "재고 관리"}
        </Link>
        <h1 className="page-heading">
          {inCareOnly ? "보유중 목록" : "파양견 재고"}
        </h1>
        <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800">
          보유중 {activeCount}마리
        </span>
      </div>

      {inCareOnly ? (
        <p className="text-sm text-slate-600">
          상태가 <strong>보호중</strong>인 아이만 표시됩니다. 입양·폐사 처리는
          수정에서 상태를 변경하세요.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {!inCareOnly ? (
        <select
          className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
          value={listMode}
          onChange={(e) =>
            setListMode(e.target.value as "active" | "month" | "all")
          }
        >
          <option value="active">보호중·진행중</option>
          <option value="month">월별 접수</option>
          <option value="all">전체</option>
        </select>
        ) : null}
        {!inCareOnly && listMode === "month" ? (
          <>
            <select
              className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {[year - 1, year, year + 1].map((y) => (
                <option key={y} value={y}>
                  {y}년
                </option>
              ))}
            </select>
            <select
              className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {m}월
                </option>
              ))}
            </select>
          </>
        ) : null}
        <Input
          className="max-w-xs"
          placeholder="이름, 품종, 보호자"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="ml-auto flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={() => exportToCsv("surrender-inventory.csv", exportRows)}
          >
            CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={() =>
              void exportToXlsx("surrender-inventory.xlsx", exportRows)
            }
          >
            XLSX
          </Button>
          {canWrite ? (
            <Button size="sm" type="button" onClick={openNew}>
              접수 등록
            </Button>
          ) : null}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>접수일</th>
                <th>이름</th>
                <th>구분</th>
                <th>품종</th>
                <th>성별</th>
                <th>나이</th>
                <th>담당</th>
                <th>상태</th>
                <th>관리비</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {listPagination.pagedItems.map((s) => (
                <tr key={s.id}>
                  <td>{formatDate(s.intakeDate)}</td>
                  <td className="font-medium">{s.petName}</td>
                  <td>{speciesLabel(s.species)}</td>
                  <td>{s.breed}</td>
                  <td>{s.gender || "-"}</td>
                  <td>{s.age}</td>
                  <td>{employeeDisplayName(data, s.staffUsername)}</td>
                  <td>{normalizeSurrenderStatus(s.status)}</td>
                  <td>{formatCurrency(s.managementFee)}</td>
                  <td>
                    {canWrite ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() => {
                        setForm({ ...s });
                        setModal(true);
                      }}
                    >
                      수정
                    </Button>
                    ) : null}
                    {canManage ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ml-1 text-red-600"
                        type="button"
                        onClick={() => remove(s.id)}
                      >
                        삭제
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ListPaginationBar pagination={listPagination} />
      </Card>

      <Modal
        open={modal}
        title={`파양견 ${form.id ? "수정" : "접수 등록"}`}
        onClose={() => setModal(false)}
        wide
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>접수일</Label>
            <Input
              type="date"
              value={form.intakeDate}
              onChange={(e) => setForm({ ...form, intakeDate: e.target.value })}
            />
          </div>
          <div>
            <Label>이름</Label>
            <Input
              value={form.petName}
              onChange={(e) => setForm({ ...form, petName: e.target.value })}
            />
          </div>
          <div>
            <Label>구분</Label>
            <Select
              value={form.species}
              onChange={(e) =>
                setForm({ ...form, species: e.target.value as Species })
              }
            >
              <option value="dog">강아지</option>
              <option value="cat">고양이</option>
            </Select>
          </div>
          <div>
            <Label>품종</Label>
            <Input
              value={form.breed}
              onChange={(e) => setForm({ ...form, breed: e.target.value })}
            />
          </div>
          <div>
            <Label>성별 / 나이</Label>
            <div className="flex gap-2">
              <Input
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                placeholder="성별"
              />
              <Input
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                placeholder="나이"
              />
            </div>
          </div>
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
          <div>
            <Label>관리비</Label>
            <Input
              type="number"
              value={form.managementFee || ""}
              onChange={(e) =>
                setForm({ ...form, managementFee: Number(e.target.value) })
              }
            />
          </div>
          <div>
            <Label>담당 직원</Label>
            <Select
              value={form.staffUsername ?? ""}
              onChange={(e) =>
                setForm({ ...form, staffUsername: e.target.value || null })
              }
            >
              <option value="">선택</option>
              {employees.map((e) => (
                <option key={e.username} value={e.username}>
                  {e.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>건강·접종 / 비고</Label>
            <Textarea
              value={form.healthStatus}
              onChange={(e) =>
                setForm({ ...form, healthStatus: e.target.value })
              }
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={() => setModal(false)}>
            취소
          </Button>
          <Button type="button" onClick={save}>
            저장
          </Button>
        </div>
      </Modal>
    </div>
  );
}