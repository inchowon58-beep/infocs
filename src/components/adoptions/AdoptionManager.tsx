"use client";

import { useMemo, useState } from "react";
import { PageToolbar } from "@/components/PageToolbar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import {
  aftercareRowClass,
  aftercareSummary,
  adoptionAftercareActive,
} from "@/lib/adoption-aftercare";
import {
  adoptionDealTotalSales,
  calcAdoptionDealEconomics,
} from "@/lib/adoption-economics";
import { petTotalAcquisitionCostForRecord } from "@/lib/pet-stock-cost";
import { liveBroadcastExtraIncentivePercent } from "@/lib/promotions";
import { isInMonth } from "@/lib/calculations";
import { adoptionSellerLabel } from "@/lib/staff";
import { exportToCsv, exportToXlsx } from "@/lib/export";
import {
  formatCurrency,
  formatDate,
  formatPercent,
  paymentMethodLabel,
  speciesLabel,
} from "@/lib/format";
import { newId } from "@/lib/store/storage";
import { useSession } from "@/components/layout/AppShell";
import type { AdoptionRecord, PaymentMethod, Species } from "@/lib/types";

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

export function AdoptionManager({ species }: { species: Species }) {
  const user = useSession();
  const userRole = user?.role;
  const userName = user?.username ?? "";
  const { data, ready, commit } = useAppData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<AdoptionRecord>(() => empty(species));
  const [statusFilter, setStatusFilter] = useState<"all" | "sold" | "stock">(
    "all",
  );

  const employees = data?.employees.filter((e) => e.isActive) ?? [];

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.adoptions
      .filter((a) => a.species === species)
      .filter((a) => {
        const inMonth =
          (a.saleDate && isInMonth(a.saleDate, year, month)) ||
          (!a.saleDate && isInMonth(a.intakeDate, year, month));
        if (!inMonth) return false;
        if (
          userRole === "employee" &&
          a.saleDate &&
          a.sellerUsername !== userName
        ) {
          return false;
        }
        if (statusFilter === "sold" && !a.saleDate) return false;
        if (statusFilter === "stock" && a.saleDate) return false;
        if (!q) return true;
        return (
          a.managementNo.toLowerCase().includes(q) ||
          a.breed.toLowerCase().includes(q) ||
          a.customerName.toLowerCase().includes(q) ||
          a.customerPhone.includes(q)
        );
      });
  }, [data, species, year, month, search, statusFilter, userRole, userName]);

  function openNew() {
    const y = year;
    const m = String(month).padStart(2, "0");
    const prefix = species === "dog" ? "DOG" : "CAT";
    const count =
      (data?.adoptions.filter((a) => a.species === species).length ?? 0) + 1;
    setForm({
      ...empty(species),
      id: newId(),
      managementNo: `${prefix}-${y}${m}-${String(count).padStart(3, "0")}`,
      sellerUsername: userRole === "employee" ? userName : null,
      sellerPhone:
        userRole === "employee"
          ? (employees.find((e) => e.username === userName)?.phone ?? "")
          : "",
    });
    setModal(true);
  }

  function openEdit(row: AdoptionRecord) {
    setForm({ ...row });
    setModal(true);
  }

  function save() {
    if (!data) return;
    const next = { ...form };
    if (!next.id) next.id = newId();
    const list = [...data.adoptions];
    const idx = list.findIndex((a) => a.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, adoptions: list });
    setModal(false);
  }

  function remove(id: string) {
    if (!data || userRole !== "master") return;
    if (!confirm("삭제하시겠습니까?")) return;
    commit({
      ...data,
      adoptions: data.adoptions.filter((a) => a.id !== id),
    });
  }

  function onSellerChange(username: string) {
    const emp = employees.find((e) => e.username === username);
    setForm((f) => ({
      ...f,
      sellerUsername: username || null,
      sellerPhone: emp?.phone ?? f.sellerPhone,
    }));
  }

  const formEcon = data ? calcAdoptionDealEconomics(form, data) : null;

  const exportRows = rows.map((a) => {
    const econ = data ? calcAdoptionDealEconomics(a, data) : null;
    return {
      구분: speciesLabel(a.species),
      관리번호: a.managementNo,
      품종: a.breed,
      성별: a.gender,
      분양매출: a.saleAmount,
      분양원가: petTotalAcquisitionCostForRecord(a),
      용품매출: a.productSalesAmount,
      용품원가: a.productCost,
      안심메디컬: a.safeMedicalAmount,
      총판매: econ?.totalSales ?? 0,
      총원가: econ?.totalCost ?? 0,
      순마진: econ?.netMargin ?? 0,
      순마진율: econ ? econ.netMarginRate.toFixed(1) : "0",
      인센합계: econ?.totalIncentive ?? 0,
      환불여부: a.aftercareRefund ? "Y" : "",
      환불금액: a.aftercareRefundAmount,
      보상여부: a.aftercareCompensation ? "Y" : "",
      보상내역: a.aftercareCompensationNote,
      분양일: a.saleDate ?? "보유중",
      담당: data ? adoptionSellerLabel(data, a) : "",
      고객: a.customerName,
      결제: paymentMethodLabel(a.paymentMethod),
    };
  });

  if (!user) {
    return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  }
  if (!ready || !data) {
    return <p className="text-sm text-slate-500">데이터 로딩 중…</p>;
  }

  return (
    <div>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            {speciesLabel(species)} 분양 관리
          </h1>
          <p className="text-sm text-slate-500">등록·수정·검색 및 엑셀 내보내기</p>
        </div>
        <select
          className="rounded-md border border-slate-200 px-2 py-1 text-sm"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "sold" | "stock")
          }
        >
          <option value="all">전체</option>
          <option value="sold">분양완료</option>
          <option value="stock">보유중</option>
        </select>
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
        onAdd={openNew}
        onExportCsv={() => exportToCsv(`${species}-adoptions.csv`, exportRows)}
        onExportXlsx={() =>
          void exportToXlsx(`${species}-adoptions.xlsx`, exportRows)
        }
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-full">
            <thead>
              <tr>
                <th>사후</th>
                <th>관리번호</th>
                <th>품종</th>
                <th>성별</th>
                <th>분양(매출/원가)</th>
                <th>용품(매출/원가)</th>
                <th>안심</th>
                <th>총판매</th>
                <th>순마진(율)</th>
                <th>라이브</th>
                <th>직원인센</th>
                <th>분양일</th>
                <th>담당</th>
                <th>고객</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const econ = calcAdoptionDealEconomics(a, data);
                const sold = !!a.saleDate;
                const totalSales = adoptionDealTotalSales(a);
                const aftercare = adoptionAftercareActive(a);
                return (
                  <tr key={a.id} className={aftercareRowClass(a)}>
                    <td className="text-xs">
                      {aftercare ? (
                        <span
                          className="inline-block max-w-[7rem] truncate rounded px-1.5 py-0.5 font-medium text-rose-800 bg-white/60"
                          title={aftercareSummary(a)}
                        >
                          {a.aftercareRefund ? "환불" : ""}
                          {a.aftercareRefund && a.aftercareCompensation
                            ? "·"
                            : ""}
                          {a.aftercareCompensation ? "보상" : ""}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="font-medium">{a.managementNo}</td>
                    <td>{a.breed}</td>
                    <td>{a.gender || "-"}</td>
                    <td className="text-xs whitespace-nowrap">
                      {sold || a.saleAmount || a.costAmount ? (
                        <>
                          <span className="block">
                            {formatCurrency(a.saleAmount)}
                          </span>
                          <span className="block text-slate-500" title="입고+경매5.5%+박스">
                            {formatCurrency(
                              petTotalAcquisitionCostForRecord(a),
                            )}
                          </span>
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="text-xs whitespace-nowrap">
                      {a.productSalesAmount || a.productCost ? (
                        <>
                          <span className="block">
                            {formatCurrency(a.productSalesAmount)}
                          </span>
                          <span className="block text-slate-500">
                            {formatCurrency(a.productCost)}
                          </span>
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      {a.safeMedicalAmount
                        ? formatCurrency(a.safeMedicalAmount)
                        : "-"}
                    </td>
                    <td className="text-xs">
                      {sold && totalSales > 0 ? (
                        <>
                          <span className="block font-medium">
                            {formatCurrency(econ.totalSales)}
                          </span>
                          <span className="block text-slate-500">
                            원가 {formatCurrency(econ.totalCost)}
                          </span>
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      {sold && totalSales > 0 ? (
                        <span>
                          {formatCurrency(econ.netMargin)}{" "}
                          <span className="text-slate-500">
                            ({formatPercent(econ.netMarginRate)})
                          </span>
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="text-center text-xs">
                      {a.liveBroadcastSale ? (
                        <span
                          className="rounded bg-blue-100 px-1.5 py-0.5 font-medium text-blue-800"
                          title="프로모션 추가 인센 적용"
                        >
                          LIVE
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="text-xs">
                      {sold && totalSales > 0 ? (
                        <span title={`분양 ${formatCurrency(econ.adoptionIncentive)} / 용품 ${formatCurrency(econ.productIncentive)} / 안심 ${formatCurrency(econ.safeMedicalIncentive)}${econ.promotionExtraIncentive > 0 ? ` / 프로모션+${formatCurrency(econ.promotionExtraIncentive)}` : ""}`}>
                          {formatCurrency(econ.totalIncentive)}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>{a.saleDate ? formatDate(a.saleDate) : "보유중"}</td>
                    <td>{adoptionSellerLabel(data, a)}</td>
                    <td>{a.customerName || "-"}</td>
                    <td>
                      <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        onClick={() => openEdit(a)}
                      >
                        수정
                      </Button>
                      {userRole === "master" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          type="button"
                          className="ml-1 text-red-600"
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
        title={`${speciesLabel(species)} 분양 ${form.id ? "수정" : "등록"}`}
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
            <Label>{speciesLabel(species)} 원가 (입고)</Label>
            <Input
              type="number"
              value={form.costAmount || ""}
              onChange={(e) =>
                setForm({ ...form, costAmount: Number(e.target.value) })
              }
            />
          </div>
          <div>
            <Label>{speciesLabel(species)} 분양가 (매출)</Label>
            <Input
              type="number"
              value={form.saleAmount || ""}
              onChange={(e) =>
                setForm({ ...form, saleAmount: Number(e.target.value) })
              }
            />
          </div>
          <div>
            <Label>안심메디컬 금액</Label>
            <Input
              type="number"
              value={form.safeMedicalAmount || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  safeMedicalAmount: Number(e.target.value),
                })
              }
            />
          </div>
          <div>
            <Label>용품 판매금액</Label>
            <Input
              type="number"
              value={form.productSalesAmount || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  productSalesAmount: Number(e.target.value),
                })
              }
            />
          </div>
          <div>
            <Label>용품 원가</Label>
            <Input
              type="number"
              value={form.productCost || ""}
              onChange={(e) =>
                setForm({ ...form, productCost: Number(e.target.value) })
              }
            />
          </div>
          {formEcon ? (
            <div className="sm:col-span-2 space-y-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <p>
                총판매 {formatCurrency(formEcon.totalSales)} − 총원가{" "}
                {formatCurrency(formEcon.totalCost)} (분양 마진{" "}
                {formatCurrency(formEcon.petMargin)} · 용품 마진{" "}
                {formatCurrency(formEcon.productMargin)} · 안심{" "}
                {formatCurrency(formEcon.safeMedicalMargin)})
              </p>
              <p>
                직원 인센 — 분양 {formatCurrency(formEcon.adoptionIncentive)} /
                용품 {formatCurrency(formEcon.productIncentive)} / 안심{" "}
                {formatCurrency(formEcon.safeMedicalIncentive)} (합계{" "}
                {formatCurrency(formEcon.totalIncentive)})
              </p>
              {formEcon.aftercareRefundAmount > 0 ? (
                <p className="text-amber-800">
                  환불 차감 −{formatCurrency(formEcon.aftercareRefundAmount)}
                </p>
              ) : null}
              <p className="font-semibold text-slate-900">
                순마진 {formatCurrency(formEcon.netMargin)} · 순마진율(총판매
                기준) {formatPercent(formEcon.netMarginRate)}
              </p>
            </div>
          ) : null}
          <div>
            <Label>분양일 (미입력 시 보유중)</Label>
            <Input
              type="date"
              value={form.saleDate ?? ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  saleDate: e.target.value || null,
                  liveBroadcastSale: e.target.value
                    ? form.liveBroadcastSale
                    : false,
                })
              }
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={form.liveBroadcastSale}
              disabled={
                !form.saleDate ||
                liveBroadcastExtraIncentivePercent(data, form.saleDate) <= 0
              }
              onChange={(e) =>
                setForm({ ...form, liveBroadcastSale: e.target.checked })
              }
            />
            라이브방송 판매 (프로모션 기간 시 추가 인센 %p 적용)
          </label>
          {form.saleDate &&
          liveBroadcastExtraIncentivePercent(data, form.saleDate) > 0 ? (
            <p className="sm:col-span-2 text-xs text-blue-700">
              적용 중: +
              {liveBroadcastExtraIncentivePercent(data, form.saleDate)}%p
              인센티브
              {formEcon && formEcon.promotionExtraIncentive > 0
                ? ` (${formatCurrency(formEcon.promotionExtraIncentive)} 추가)`
                : ""}
            </p>
          ) : form.saleDate ? (
            <p className="sm:col-span-2 text-xs text-slate-500">
              이 분양일에는 라이브 프로모션이 없습니다.
            </p>
          ) : null}
          <div>
            <Label>담당 판매자</Label>
            <Select
              value={form.sellerUsername ?? ""}
              onChange={(e) => onSellerChange(e.target.value)}
              disabled={userRole === "employee"}
            >
              <option value="">선택</option>
              {employees.map((e) => (
                <option key={e.username} value={e.username}>
                  {e.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>판매자 연락처</Label>
            <Input
              value={form.sellerPhone}
              onChange={(e) =>
                setForm({ ...form, sellerPhone: e.target.value })
              }
            />
          </div>
          <div>
            <Label>고객 이름</Label>
            <Input
              value={form.customerName}
              onChange={(e) =>
                setForm({ ...form, customerName: e.target.value })
              }
            />
          </div>
          <div>
            <Label>고객 연락처</Label>
            <Input
              value={form.customerPhone}
              onChange={(e) =>
                setForm({ ...form, customerPhone: e.target.value })
              }
            />
          </div>
          <div className="sm:col-span-2">
            <Label>고객 주소</Label>
            <Input
              value={form.customerAddress}
              onChange={(e) =>
                setForm({ ...form, customerAddress: e.target.value })
              }
            />
          </div>
          <div>
            <Label>결제수단</Label>
            <Select
              value={form.paymentMethod ?? ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  paymentMethod: (e.target.value || null) as PaymentMethod | null,
                })
              }
            >
              <option value="">선택</option>
              <option value="card">카드</option>
              <option value="cash">현금</option>
              <option value="transfer">계좌이체</option>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>비고</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="sm:col-span-2 mt-1 border-t border-slate-200 pt-4">
            <h4 className="text-sm font-semibold text-slate-900">사후관리</h4>
            <p className="mt-0.5 text-xs text-slate-500">
              환불·보상 건은 목록에서 색으로 표시됩니다.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300"
                  checked={form.aftercareRefund}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      aftercareRefund: e.target.checked,
                      aftercareRefundAmount: e.target.checked
                        ? form.aftercareRefundAmount
                        : 0,
                    })
                  }
                />
                환불
              </label>
              {form.aftercareRefund ? (
                <div>
                  <Label>환불 금액</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.aftercareRefundAmount || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        aftercareRefundAmount: Number(e.target.value),
                      })
                    }
                  />
                </div>
              ) : (
                <div />
              )}
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300"
                  checked={form.aftercareCompensation}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      aftercareCompensation: e.target.checked,
                      aftercareCompensationNote: e.target.checked
                        ? form.aftercareCompensationNote
                        : "",
                    })
                  }
                />
                보상
              </label>
              {form.aftercareCompensation ? (
                <div className="sm:col-span-2">
                  <Label>보상 내역</Label>
                  <Textarea
                    placeholder="보상·케어 내용을 입력하세요"
                    value={form.aftercareCompensationNote}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        aftercareCompensationNote: e.target.value,
                      })
                    }
                  />
                </div>
              ) : null}
            </div>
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