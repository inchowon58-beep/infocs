"use client";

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
import {
  calcHotelNights,
  calcHotelTotal,
  isInMonth,
} from "@/lib/calculations";
import { exportToCsv, exportToXlsx } from "@/lib/export";
import { formatCurrency, formatDate, speciesLabel } from "@/lib/format";
import {
  PAYMENT_METHOD_OPTIONS,
  applyHotelCashCard,
  formatHotelPayment,
  splitCashCard,
} from "@/lib/payment-methods";
import { employeeDisplayName } from "@/lib/staff";
import { newId } from "@/lib/store/storage";
import { useSession, useStaffProfile } from "@/components/layout/AppShell";
import {
  canManageAllRecords,
  canWriteOperational,
} from "@/lib/permissions";
import { checkOutFromStayNights } from "@/lib/hotel-booking";
import { PageMonthSummary } from "@/components/ui/PageMonthSummary";
import { hotelMonthSummary } from "@/lib/page-month-summary";
import type { HotelRecord, PaymentMethod, Species } from "@/lib/types";

const todayIso = () => new Date().toISOString().slice(0, 10);

const blank = (): HotelRecord => {
  const checkIn = todayIso();
  return {
  id: "",
  checkIn,
  checkOut: checkOutFromStayNights(checkIn, 1),
  petName: "",
  species: "dog",
  breed: "",
  gender: "",
  weightKg: null,
  guardianName: "",
  guardianPhone: "",
  guardianAddress: "",
  roomNo: "",
  nightlyRate: 0,
  extraCharges: 0,
  totalAmount: 0,
  staffUsername: null,
  paymentMethod: null,
  paymentCashAmount: 0,
  paymentCardAmount: 0,
  notes: "",
};
};

export function HotelManager() {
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
  const [form, setForm] = useState<HotelRecord>(blank);

  const employees = data?.employees.filter((e) => e.isActive) ?? [];

  const nights = calcHotelNights(form.checkIn, form.checkOut);
  const lodgingSubtotal = nights * (form.nightlyRate || 0);
  const previewTotal = calcHotelTotal(nights, form.nightlyRate, form.extraCharges);

  function setCheckIn(date: string) {
    const n = Math.max(1, calcHotelNights(date, form.checkOut) || 1);
    setForm({
      ...form,
      checkIn: date,
      checkOut: checkOutFromStayNights(date, n),
    });
  }

  function setStayNights(count: number) {
    const n = Math.max(1, Math.floor(count) || 1);
    setForm({
      ...form,
      checkOut: checkOutFromStayNights(form.checkIn, n),
    });
  }

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.hotels.filter((h) => {
      if (!isInMonth(h.checkIn, year, month)) return false;
      if (userRole === "employee" && h.staffUsername !== userName)
        return false;
      if (!q) return true;
      return (
        h.petName.toLowerCase().includes(q) ||
        h.guardianName.toLowerCase().includes(q) ||
        h.guardianPhone.includes(q) ||
        h.breed.toLowerCase().includes(q)
      );
    });
  }, [data, year, month, search, userRole, userName]);

  const monthSummary = useMemo(() => {
    if (!data) return null;
    return hotelMonthSummary(data, year, month, userRole, userName);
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

  function openEdit(row: HotelRecord) {
    setForm({ ...row });
    setModal(true);
  }

  function save() {
    if (!data || !canWrite) return;
    const n = calcHotelNights(form.checkIn, form.checkOut);
    const total = calcHotelTotal(n, form.nightlyRate, form.extraCharges);
    const next = applyHotelCashCard({ ...form, totalAmount: total });
    if (!next.id) next.id = newId();
    const list = [...data.hotels];
    const idx = list.findIndex((h) => h.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, hotels: list });
    setModal(false);
  }

  function remove(id: string) {
    if (!data || !canManage) return;
    if (!confirm("삭제하시겠습니까?")) return;
    commit({ ...data, hotels: data.hotels.filter((h) => h.id !== id) });
  }

  const exportRows = rows.map((h) => ({
    입실일: h.checkIn,
    퇴실일: h.checkOut,
    숙박일수: calcHotelNights(h.checkIn, h.checkOut),
    반려동물: h.petName,
    종류: speciesLabel(h.species),
    품종: h.breed,
    보호자: h.guardianName,
    연락처: h.guardianPhone,
    객실: h.roomNo,
    총액: h.totalAmount,
    담당: data ? employeeDisplayName(data, h.staffUsername) : "",
    결제: formatHotelPayment(h),
  }));

  if (!user) return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  if (!ready || !data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  return (
    <div>
      <h1 className="page-heading mb-4">호텔 관리</h1>
      {!canWrite ? (
        <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          작성·수정 권한이 없습니다. 조회만 가능합니다.
        </p>
      ) : null}
      <PageToolbar
        year={year}
        month={month}
        onMonthChange={(y, m) => {
          setYear(y);
          setMonth(m);
        }}
        search={search}
        onSearchChange={setSearch}
        onAdd={canWrite ? openNew : undefined}
        onExportCsv={() => exportToCsv("hotels.csv", exportRows)}
        onExportXlsx={() => void exportToXlsx("hotels.xlsx", exportRows)}
      />

      {monthSummary ? (
        <PageMonthSummary
          year={year}
          month={month}
          items={[
            {
              label: "현재 입실",
              value: `${monthSummary.currentlyStaying.toLocaleString("ko-KR")}마리`,
            },
            {
              label: "다녀간 아기",
              value: `${monthSummary.departedInMonth.toLocaleString("ko-KR")}마리`,
            },
            {
              label: "총매출",
              value: formatCurrency(monthSummary.monthRevenue),
              emphasize: true,
            },
          ]}
        />
      ) : null}

      <div className="space-y-3 md:hidden">
        {listPagination.pagedItems.map((h) => (
          <MobileRecordCard
            key={h.id}
            title={h.petName}
            subtitle={`${speciesLabel(h.species)} · ${h.breed || "품종미상"}`}
            onClick={() => openEdit(h)}
            meta={[
              {
                label: "일정",
                value: `${formatDate(h.checkIn)} ~ ${formatDate(h.checkOut)}`,
              },
              { label: "숙박", value: `${calcHotelNights(h.checkIn, h.checkOut)}박` },
              { label: "보호자", value: h.guardianName || "—" },
              { label: "총액", value: formatCurrency(h.totalAmount) },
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
                    remove(h.id);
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
                <th>입실</th>
                <th>퇴실</th>
                <th>일수</th>
                <th>이름</th>
                <th>성별</th>
                <th>보호자</th>
                <th>객실</th>
                <th>총액</th>
                <th>담당</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {listPagination.pagedItems.map((h) => (
                <tr key={h.id}>
                  <td>{formatDate(h.checkIn)}</td>
                  <td>{formatDate(h.checkOut)}</td>
                  <td>{calcHotelNights(h.checkIn, h.checkOut)}박</td>
                  <td>{h.petName}</td>
                  <td>{h.gender || "-"}</td>
                  <td>{h.guardianName}</td>
                  <td>{h.roomNo}</td>
                  <td>{formatCurrency(h.totalAmount)}</td>
                  <td>{employeeDisplayName(data, h.staffUsername)}</td>
                  <td>
                    {canWrite ? (
                    <Button size="sm" variant="secondary" type="button" onClick={() => openEdit(h)}>
                      수정
                    </Button>
                    ) : null}
                    {canManage ? (
                      <Button size="sm" variant="ghost" className="ml-1 text-red-600" type="button" onClick={() => remove(h.id)}>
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

      <Modal open={modal} title="호텔 이용 등록" onClose={() => setModal(false)} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
              요금 · 숙박
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <Label>입실일</Label>
                <Input
                  type="date"
                  className="min-h-11"
                  value={form.checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                />
              </div>
              <div>
                <Label>숙박 일수</Label>
                <Input
                  type="number"
                  min={1}
                  className="min-h-11"
                  value={nights || ""}
                  onChange={(e) => setStayNights(Number(e.target.value))}
                />
              </div>
              <div>
                <Label>1박 단가</Label>
                <Input
                  type="number"
                  min={0}
                  className="min-h-11"
                  value={form.nightlyRate || ""}
                  onChange={(e) =>
                    setForm({ ...form, nightlyRate: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label>퇴실일</Label>
                <Input
                  type="date"
                  className="min-h-11"
                  value={form.checkOut}
                  onChange={(e) =>
                    setForm({ ...form, checkOut: e.target.value })
                  }
                />
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-800">
              {formatCurrency(form.nightlyRate || 0)} × {nights}박 ={" "}
              <span className="font-semibold">
                {formatCurrency(lodgingSubtotal)}
              </span>
              {(form.extraCharges || 0) > 0 ? (
                <>
                  {" "}
                  + 추가 {formatCurrency(form.extraCharges)} = 총{" "}
                  <span className="font-semibold text-indigo-900">
                    {formatCurrency(previewTotal)}
                  </span>
                </>
              ) : (
                <>
                  {" "}
                  ·{" "}
                  <span className="font-semibold text-indigo-900">
                    총 {formatCurrency(previewTotal)}
                  </span>
                </>
              )}
            </p>
          </div>
          <div>
            <Label>반려동물 이름</Label>
            <Input value={form.petName} onChange={(e) => setForm({ ...form, petName: e.target.value })} />
          </div>
          <div>
            <Label>종류</Label>
            <Select value={form.species} onChange={(e) => setForm({ ...form, species: e.target.value as Species })}>
              <option value="dog">강아지</option>
              <option value="cat">고양이</option>
            </Select>
          </div>
          <div>
            <Label>품종</Label>
            <Input value={form.breed} onChange={(e) => setForm({ ...form, breed: e.target.value })} />
          </div>
          <div>
            <Label>성별</Label>
            <Input value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} />
          </div>
          <div>
            <Label>체중(kg)</Label>
            <Input type="number" step="0.1" value={form.weightKg ?? ""} onChange={(e) => setForm({ ...form, weightKg: e.target.value ? Number(e.target.value) : null })} />
          </div>
          <div>
            <Label>보호자 이름</Label>
            <Input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
          </div>
          <div>
            <Label>보호자 연락처</Label>
            <Input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <Label>보호자 주소</Label>
            <Input value={form.guardianAddress} onChange={(e) => setForm({ ...form, guardianAddress: e.target.value })} />
          </div>
          <div>
            <Label>객실 번호</Label>
            <Input value={form.roomNo} onChange={(e) => setForm({ ...form, roomNo: e.target.value })} />
          </div>
          <div>
            <Label>추가요금</Label>
            <Input type="number" value={form.extraCharges || ""} onChange={(e) => setForm({ ...form, extraCharges: Number(e.target.value) })} />
          </div>
          <div>
            <Label>담당 직원</Label>
            <Select value={form.staffUsername ?? ""} onChange={(e) => setForm({ ...form, staffUsername: e.target.value || null })} disabled={!canManage}>
              <option value="">선택</option>
              {employees.map((e) => (
                <option key={e.username} value={e.username}>{e.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>결제수단</Label>
            <Select
              value={form.paymentMethod ?? ""}
              onChange={(e) => {
                const method = (e.target.value || null) as PaymentMethod | null;
                setForm({
                  ...form,
                  paymentMethod: method,
                  paymentCashAmount:
                    method === "cash_card" ? form.paymentCashAmount : 0,
                  paymentCardAmount: 0,
                });
              }}
            >
              <option value="">선택</option>
              {PAYMENT_METHOD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
          {form.paymentMethod === "cash_card" ? (
            <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <Label>현금 금액</Label>
              <Input
                type="number"
                min={0}
                max={previewTotal}
                className="mt-1"
                value={form.paymentCashAmount || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentCashAmount: Number(e.target.value),
                  })
                }
              />
              <p className="mt-2 text-sm text-slate-700">
                카드{" "}
                {formatCurrency(
                  splitCashCard(previewTotal, form.paymentCashAmount).card,
                )}{" "}
                · 총 {formatCurrency(previewTotal)}
              </p>
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <Label>특이사항</Label>
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={() => setModal(false)}>취소</Button>
          <Button type="button" onClick={save}>저장</Button>
        </div>
      </Modal>
    </div>
  );
}