"use client";

import { useMemo, useState } from "react";
import { PageToolbar } from "@/components/PageToolbar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import {
  calcHotelNights,
  calcHotelTotal,
  isInMonth,
} from "@/lib/calculations";
import { exportToCsv, exportToXlsx } from "@/lib/export";
import { formatCurrency, formatDate, paymentMethodLabel, speciesLabel } from "@/lib/format";
import { employeeDisplayName } from "@/lib/staff";
import { newId } from "@/lib/store/storage";
import { useSession } from "@/components/layout/AppShell";
import type { HotelRecord, PaymentMethod, Species } from "@/lib/types";

const blank = (): HotelRecord => ({
  id: "",
  checkIn: new Date().toISOString().slice(0, 10),
  checkOut: new Date().toISOString().slice(0, 10),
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
  notes: "",
});

export function HotelManager() {
  const user = useSession();
  const userRole = user?.role;
  const userName = user?.username ?? "";
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<HotelRecord>(blank);

  const employees = data?.employees.filter((e) => e.isActive) ?? [];

  const nights = calcHotelNights(form.checkIn, form.checkOut);
  const previewTotal = calcHotelTotal(nights, form.nightlyRate, form.extraCharges);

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
    if (!data) return;
    const n = calcHotelNights(form.checkIn, form.checkOut);
    const total = calcHotelTotal(n, form.nightlyRate, form.extraCharges);
    const next = { ...form, totalAmount: total };
    if (!next.id) next.id = newId();
    const list = [...data.hotels];
    const idx = list.findIndex((h) => h.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, hotels: list });
    setModal(false);
  }

  function remove(id: string) {
    if (!data || userRole !== "master") return;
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
    결제: paymentMethodLabel(h.paymentMethod),
  }));

  if (!user) return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  if (!ready || !data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  return (
    <div>
      <h1 className="mb-4 text-lg font-bold">호텔 관리</h1>
      <PageToolbar
        year={year}
        month={month}
        onMonthChange={(y, m) => {
          setYear(y);
          setMonth(m);
        }}
        search={search}
        onSearchChange={setSearch}
        onAdd={openNew}
        onExportCsv={() => exportToCsv("hotels.csv", exportRows)}
        onExportXlsx={() => void exportToXlsx("hotels.xlsx", exportRows)}
      />
      <Card className="overflow-hidden">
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
              {rows.map((h) => (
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
                    <Button size="sm" variant="secondary" type="button" onClick={() => openEdit(h)}>
                      수정
                    </Button>
                    {user.role === "master" ? (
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
      </Card>

      <Modal open={modal} title="호텔 이용 등록" onClose={() => setModal(false)} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>입실일</Label>
            <Input type="date" value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} />
          </div>
          <div>
            <Label>퇴실일</Label>
            <Input type="date" value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} />
          </div>
          <div className="sm:col-span-2 text-sm text-slate-600">
            숙박 {nights}박 · 예상 총액 {formatCurrency(previewTotal)}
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
            <Label>1박 단가</Label>
            <Input type="number" value={form.nightlyRate || ""} onChange={(e) => setForm({ ...form, nightlyRate: Number(e.target.value) })} />
          </div>
          <div>
            <Label>추가요금</Label>
            <Input type="number" value={form.extraCharges || ""} onChange={(e) => setForm({ ...form, extraCharges: Number(e.target.value) })} />
          </div>
          <div>
            <Label>담당 직원</Label>
            <Select value={form.staffUsername ?? ""} onChange={(e) => setForm({ ...form, staffUsername: e.target.value || null })} disabled={user.role === "employee"}>
              <option value="">선택</option>
              {employees.map((e) => (
                <option key={e.username} value={e.username}>{e.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>결제수단</Label>
            <Select value={form.paymentMethod ?? ""} onChange={(e) => setForm({ ...form, paymentMethod: (e.target.value || null) as PaymentMethod | null })}>
              <option value="">선택</option>
              <option value="card">카드</option>
              <option value="cash">현금</option>
              <option value="transfer">계좌이체</option>
            </Select>
          </div>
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