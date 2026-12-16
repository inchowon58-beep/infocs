"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import { calcMargin, isInMonth } from "@/lib/calculations";
import { exportToCsv, exportToXlsx } from "@/lib/export";
import { formatCurrency, formatDate, speciesLabel } from "@/lib/format";
import {
  petAcquisitionExtras,
  petTotalAcquisitionCost,
} from "@/lib/pet-stock-cost";
import { newId } from "@/lib/store/storage";
import { useSession } from "@/components/layout/AppShell";
import type { AdoptionRecord, Species } from "@/lib/types";

const empty = (species: Species): AdoptionRecord => ({
  id: "",
  species,
  managementNo: "",
  breed: "",
  gender: "",
  intakeDate: new Date().toISOString().slice(0, 10),
  source: "",
  kennelLocation: "",
  costAmount: 0,
  saleAmount: 0,
  safeMedicalAmount: 0,
  safeMedicalCost: 0,
  productSalesAmount: 0,
  productCost: 0,
  consultantName: "",
  saleDate: null,
  sellerUsername: null,
  sellerPhone: "",
  customerName: "",
  customerPhone: "",
  customerAddress: "",
  paymentMethod: null,
  notes: "",
  aftercareRefund: false,
  aftercareRefundAmount: 0,
  aftercareCompensation: false,
  aftercareCompensationNote: "",
  liveBroadcastSale: false,
});

export function InventoryPetStock({ species }: { species: Species }) {
  const user = useSession();
  const userRole = user?.role;
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<AdoptionRecord>(() => empty(species));
  const [listMode, setListMode] = useState<"stock" | "month" | "all">("stock");

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.adoptions
      .filter((a) => a.species === species)
      .filter((a) => {
        if (listMode === "stock") return !a.saleDate;
        if (listMode === "month") {
          const inMonth =
            (a.saleDate && isInMonth(a.saleDate, year, month)) ||
            (!a.saleDate && isInMonth(a.intakeDate, year, month));
          if (!inMonth) return false;
        }
        if (!q) return true;
        return (
          a.managementNo.toLowerCase().includes(q) ||
          a.breed.toLowerCase().includes(q) ||
          a.kennelLocation.toLowerCase().includes(q) ||
          a.source.toLowerCase().includes(q)
        );
      });
  }, [data, species, listMode, year, month, search]);

  function openNew() {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const prefix = species === "dog" ? "DOG" : "CAT";
    const count =
      (data?.adoptions.filter((a) => a.species === species).length ?? 0) + 1;
    setForm({
      ...empty(species),
      id: newId(),
      managementNo: `${prefix}-${y}${m}-${String(count).padStart(3, "0")}`,
      saleDate: null,
      saleAmount: 0,
    });
    setModal(true);
  }

  function save() {
    if (!data) return;
    const next = { ...form, species };
    if (!next.id) next.id = newId();
    if (!next.saleDate) {
      next.saleAmount = next.saleAmount || 0;
    }
    const list = [...data.adoptions];
    const idx = list.findIndex((a) => a.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, adoptions: list });
    setModal(false);
  }

  function remove(id: string) {
    if (!data || userRole !== "master") return;
    if (!confirm("재고에서 삭제하시겠습니까?")) return;
    commit({
      ...data,
      adoptions: data.adoptions.filter((a) => a.id !== id),
    });
  }

  const exportRows = rows.map((a) => {
    const extra = petAcquisitionExtras(a.costAmount);
    const total = petTotalAcquisitionCost(a.costAmount);
    return {
      관리번호: a.managementNo,
      품종: a.breed,
      성별: a.gender,
      입고일: a.intakeDate,
      입고처: a.source,
      위치: a.kennelLocation,
      입고금액: a.costAmount,
      경매수수료5_5: extra.auctionFee,
      박스비: extra.boxCost,
      총원가: total,
      상태: a.saleDate ? "분양완료" : "보유중",
      비고: a.notes,
    };
  });

  const formExtras = petAcquisitionExtras(form.costAmount);
  const formTotalCost = petTotalAcquisitionCost(form.costAmount);
  const margin = calcMargin(form.saleAmount, formTotalCost);

  if (!user) {
    return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  }
  if (!ready || !data) {
    return <p className="text-sm text-slate-500">로딩 중…</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/inventory"
          className="inline-flex items-center text-sm text-slate-600 hover:text-slate-900"
        >
          <ChevronLeft className="mr-0.5 h-4 w-4" />
          재고 관리
        </Link>
        <h1 className="text-lg font-bold text-slate-900">
          {speciesLabel(species)} 재고
        </h1>
        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
          보유{" "}
          {
            data.adoptions.filter((a) => a.species === species && !a.saleDate)
              .length
          }
          마리
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          className="rounded-md border border-slate-200 px-2 py-1.5 text-sm"
          value={listMode}
          onChange={(e) =>
            setListMode(e.target.value as "stock" | "month" | "all")
          }
        >
          <option value="stock">보유중만</option>
          <option value="month">월별 입고·출고</option>
          <option value="all">전체 이력</option>
        </select>
        {listMode === "month" ? (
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
          placeholder="품종, 관리번호, 위치, 입고처"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="ml-auto flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={() => exportToCsv(`${species}-inventory.csv`, exportRows)}
          >
            CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={() =>
              void exportToXlsx(`${species}-inventory.xlsx`, exportRows)
            }
          >
            XLSX
          </Button>
          <Button size="sm" type="button" onClick={openNew}>
            입고 등록
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>관리번호</th>
                <th>품종</th>
                <th>성별</th>
                <th>입고일</th>
                <th>입고처</th>
                <th>견사·묘사</th>
                <th>비용(총)</th>
                <th>상태</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const extra = petAcquisitionExtras(a.costAmount);
                const total = petTotalAcquisitionCost(a.costAmount);
                return (
                <tr key={a.id}>
                  <td className="font-medium">{a.managementNo}</td>
                  <td>{a.breed}</td>
                  <td>{a.gender}</td>
                  <td>{formatDate(a.intakeDate)}</td>
                  <td>{a.source}</td>
                  <td>{a.kennelLocation}</td>
                  <td className="text-xs whitespace-nowrap">
                    <span className="block font-medium">{formatCurrency(total)}</span>
                    <span className="block text-slate-500" title="입고+경매5.5%+박스1,000원">
                      입고 {formatCurrency(a.costAmount)} · 수수료{" "}
                      {formatCurrency(extra.auctionFee)} · 박스{" "}
                      {formatCurrency(extra.boxCost)}
                    </span>
                  </td>
                  <td>
                    {a.saleDate ? (
                      <span className="text-slate-500">분양완료</span>
                    ) : (
                      <span className="font-medium text-blue-700">보유중</span>
                    )}
                  </td>
                  <td>
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() => {
                        setForm({ ...a });
                        setModal(true);
                      }}
                    >
                      수정
                    </Button>
                    {userRole === "master" ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ml-1 text-red-600"
                        type="button"
                        onClick={() => remove(a.id)}
                      >
                        삭제
                      </Button>
                    ) : null}
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modal}
        title={`${speciesLabel(species)} 재고 ${form.id ? "수정" : "입고 등록"}`}
        onClose={() => setModal(false)}
        wide
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>개체관리번호</Label>
            <Input
              value={form.managementNo}
              onChange={(e) =>
                setForm({ ...form, managementNo: e.target.value })
              }
            />
          </div>
          <div>
            <Label>품종</Label>
            <Input
              value={form.breed}
              onChange={(e) => setForm({ ...form, breed: e.target.value })}
            />
          </div>
          <div>
            <Label>성별</Label>
            <Input
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
            />
          </div>
          <div>
            <Label>입고일</Label>
            <Input
              type="date"
              value={form.intakeDate}
              onChange={(e) => setForm({ ...form, intakeDate: e.target.value })}
            />
          </div>
          <div>
            <Label>입고처</Label>
            <Input
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
            />
          </div>
          <div>
            <Label>견사(묘사) 위치</Label>
            <Input
              value={form.kennelLocation}
              onChange={(e) =>
                setForm({ ...form, kennelLocation: e.target.value })
              }
            />
          </div>
          <div>
            <Label>입고금액(원가)</Label>
            <Input
              type="number"
              value={form.costAmount || ""}
              onChange={(e) =>
                setForm({ ...form, costAmount: Number(e.target.value) })
              }
            />
          </div>
          <div className="sm:col-span-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <p>
              경매장 수수료 5.5%: {formatCurrency(formExtras.auctionFee)} ·
              박스 1,000원/마리: {formatCurrency(formExtras.boxCost)}
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              총 매입 비용: {formatCurrency(formTotalCost)}
            </p>
          </div>
          <div>
            <Label>예정 분양가 (선택)</Label>
            <Input
              type="number"
              value={form.saleAmount || ""}
              onChange={(e) =>
                setForm({ ...form, saleAmount: Number(e.target.value) })
              }
            />
          </div>
          <div>
            <Label>분양일 (입력 시 분양완료)</Label>
            <Input
              type="date"
              value={form.saleDate ?? ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  saleDate: e.target.value || null,
                })
              }
            />
          </div>
          {form.saleAmount > 0 ? (
            <div className="sm:col-span-2 text-sm text-slate-600">
              예상 마진 {formatCurrency(margin.margin)}
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <Label>비고</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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