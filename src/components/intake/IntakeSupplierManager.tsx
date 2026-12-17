"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import { useSession } from "@/components/layout/AppShell";
import { canManageAllRecords } from "@/lib/permissions";
import {
  WEEKDAYS,
  formatAuctionDays,
} from "@/lib/intake-suppliers";
import { newId } from "@/lib/store/storage";
import type { IntakeSupplier, WeekdayKey } from "@/lib/types";

const blank = (): IntakeSupplier => ({
  id: "",
  name: "",
  address: "",
  phone: "",
  auctionDays: [],
  notes: "",
});

export function IntakeSupplierManager() {
  const user = useSession();
  const { data, ready, commit } = useAppData();
  const canManage = canManageAllRecords(user);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<IntakeSupplier>(blank);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return (data.intakeSuppliers ?? [])
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.phone.includes(q) ||
          s.address.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name, "ko"));
  }, [data, search]);

  function openNew() {
    setForm({ ...blank(), id: newId() });
    setModal(true);
  }

  function openEdit(row: IntakeSupplier) {
    setForm({ ...row, auctionDays: [...row.auctionDays] });
    setModal(true);
  }

  function toggleDay(key: WeekdayKey) {
    if (!canManage) return;
    setForm((f) => {
      const has = f.auctionDays.includes(key);
      return {
        ...f,
        auctionDays: has
          ? f.auctionDays.filter((d) => d !== key)
          : [...f.auctionDays, key],
      };
    });
  }

  function save() {
    if (!data || !canManage) return;
    const next = { ...form };
    if (!next.id) next.id = newId();
    const list = [...(data.intakeSuppliers ?? [])];
    const idx = list.findIndex((s) => s.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, intakeSuppliers: list });
    setModal(false);
  }

  function remove(id: string) {
    if (!data || !canManage) return;
    if (!confirm("이 입고처를 삭제하시겠습니까?")) return;
    commit({
      ...data,
      intakeSuppliers: (data.intakeSuppliers ?? []).filter((s) => s.id !== id),
    });
  }

  if (!user) return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  if (!ready || !data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  return (
    <div className="space-y-4">
      <Link
        href="/inventory"
        className="inline-flex items-center text-sm text-slate-600 hover:text-slate-900"
      >
        <ChevronLeft className="mr-0.5 h-4 w-4" />
        재고 관리
      </Link>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-heading">입고처 관리</h1>
          <p className="text-sm text-slate-500">
            경매장·입고처 정보를 등록하면 재고·분양 입고 시 자동 입력됩니다.
          </p>
        </div>
        {canManage ? (
          <Button type="button" onClick={openNew}>
            입고처 등록
          </Button>
        ) : null}
      </div>

      {!canManage ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          조회만 가능합니다. 등록·수정은 관리자 권한이 필요합니다.
        </p>
      ) : null}

      <Input
        className="max-w-md"
        placeholder="입고처명, 연락처, 주소 검색"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            등록된 입고처가 없습니다. 코아스 등 경매장을 추가해 주세요.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-full">
              <thead>
                <tr>
                  <th>입고처</th>
                  <th>연락처</th>
                  <th>주소</th>
                  <th>경매일</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td className="font-medium">{s.name}</td>
                    <td>{s.phone || "—"}</td>
                    <td className="max-w-xs truncate">{s.address || "—"}</td>
                    <td>{formatAuctionDays(s.auctionDays)}</td>
                    <td>
                      {canManage ? (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            type="button"
                            onClick={() => openEdit(s)}
                          >
                            수정
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="ml-1 text-red-600"
                            type="button"
                            onClick={() => remove(s.id)}
                          >
                            삭제
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          type="button"
                          onClick={() => openEdit(s)}
                        >
                          보기
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modal}
        title={form.name ? `${form.name} 수정` : "입고처 등록"}
        onClose={() => setModal(false)}
        wide
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>입고처명</Label>
            <Input
              value={form.name}
              disabled={!canManage}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <Label>연락처</Label>
            <Input
              value={form.phone}
              disabled={!canManage}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>주소</Label>
            <Input
              value={form.address}
              disabled={!canManage}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>경매일 (요일)</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {WEEKDAYS.map((d) => {
                const on = form.auctionDays.includes(d.key);
                return (
                  <button
                    key={d.key}
                    type="button"
                    disabled={!canManage}
                    className={clsx(
                      "min-h-10 min-w-[3rem] rounded-xl border px-3 text-sm font-medium transition-colors disabled:opacity-60",
                      on
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-slate-600",
                    )}
                    onClick={() => toggleDay(d.key)}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label>비고</Label>
            <Textarea
              value={form.notes}
              disabled={!canManage}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={() => setModal(false)}>
            {canManage ? "취소" : "닫기"}
          </Button>
          {canManage ? (
            <Button type="button" onClick={save} disabled={!form.name.trim()}>
              저장
            </Button>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}