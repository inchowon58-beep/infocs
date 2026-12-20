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
  adoptionPaymentSplitTotal,
  formatAdoptionPayment,
  syncAdoptionPaymentMethod,
} from "@/lib/adoption-payment";
import {
  PAYMENT_METHOD_OPTIONS,
  applyAdoptionPaymentByMethod,
  splitCashCard,
} from "@/lib/payment-methods";
import {
  formatCurrency,
  formatDate,
  formatPercent,
  speciesLabel,
} from "@/lib/format";
import { newId } from "@/lib/store/storage";
import { useSession, useStaffProfile } from "@/components/layout/AppShell";
import {
  canManageAllRecords,
  canWriteOperational,
} from "@/lib/permissions";
import { IntakeSupplierPicker } from "@/components/intake/IntakeSupplierPicker";
import { PageMonthSummary } from "@/components/ui/PageMonthSummary";
import { adoptionSpeciesMonthSummary } from "@/lib/page-month-summary";
import { adoptionSaleTypeLabel } from "@/lib/intake-suppliers";
import type {
  AdoptionRecord,
  AdoptionSaleType,
  PaymentMethod,
  Species,
} from "@/lib/types";

const empty = (species: Species): AdoptionRecord => ({
  id: "",
  species,
  managementNo: "",
  breed: "",
  gender: "",
  birthDate: "",
  farmName: "",
  intakeDate: new Date().toISOString().slice(0, 10),
  supplierId: null,
  source: "",
  sourcePhone: "",
  sourceAddress: "",
  cageNo: "",
  color: "",
  kennelLocation: "",
  costAmount: 0,
  saleAmount: 0,
  safeMedicalAmount: 0,
  safeMedicalCost: 0,
  productSalesAmount: 0,
  productCost: 0,
  consultantName: "",
  saleDate: null,
  saleType: null,
  sellerUsername: null,
  sellerPhone: "",
  customerName: "",
  customerPhone: "",
  customerAddress: "",
  paymentMethod: null,
  paymentCardAmount: 0,
  paymentCashAmount: 0,
  paymentTransferAmount: 0,
  notes: "",
  aftercareRefund: false,
  aftercareRefundAmount: 0,
  aftercareCompensation: false,
  aftercareCompensationNote: "",
  liveBroadcastSale: false,
  animalRegNo: "",
});

export function AdoptionManager({ species }: { species: Species }) {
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

  const monthSummary = useMemo(() => {
    if (!data) return null;
    return adoptionSpeciesMonthSummary(
      data,
      species,
      year,
      month,
      userRole,
      userName,
    );
  }, [data, species, year, month, userRole, userName]);

  const listPagination = useListPagination(rows);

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
    if (!data || !canWrite) return;
    let next = syncAdoptionPaymentMethod({ ...form });
    const econ = calcAdoptionDealEconomics(next, data);
    next = applyAdoptionPaymentByMethod(next, econ.totalSales);
    if (!next.id) next.id = newId();
    const list = [...data.adoptions];
    const idx = list.findIndex((a) => a.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, adoptions: list });
    setModal(false);
  }

  function remove(id: string) {
    if (!data || !canManage) return;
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
      생일: a.birthDate || "",
      농장이름: a.farmName || "",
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
      분양형태: adoptionSaleTypeLabel(a.saleType),
      담당: data ? adoptionSellerLabel(data, a) : "",
      고객: a.customerName,
      결제: formatAdoptionPayment(a),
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
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-heading">
            {speciesLabel(species)} 분양 관리
          </h1>
          <p className="hidden text-sm text-slate-500 sm:block">
            등록·수정·검색 및 엑셀 내보내기
          </p>
        </div>
        <select
          className="min-h-11 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm sm:w-auto"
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

      {!canWrite ? (
        <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          작성·수정 권한이 없습니다. 조회만 가능합니다. (마스터가 직원 설정에서
          권한을 부여할 수 있습니다.)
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
        onExportCsv={() => exportToCsv(`${species}-adoptions.csv`, exportRows)}
        onExportXlsx={() =>
          void exportToXlsx(`${species}-adoptions.xlsx`, exportRows)
        }
      />

      {monthSummary ? (
        <PageMonthSummary
          year={year}
          month={month}
          items={[
            {
              label: "분양 마릿수",
              value: `${monthSummary.soldCount.toLocaleString("ko-KR")}마리`,
            },
            {
              label: "총매출",
              value: formatCurrency(monthSummary.totalSales),
            },
            {
              label: "총원가",
              value: formatCurrency(monthSummary.totalCost),
            },
            {
              label: "수익",
              value: formatCurrency(monthSummary.profit),
              emphasize: true,
            },
          ]}
        />
      ) : null}

      <div className="space-y-3 md:hidden">
        {listPagination.pagedItems.map((a) => {
          const econ = calcAdoptionDealEconomics(a, data);
          const sold = !!a.saleDate;
          const aftercare = adoptionAftercareActive(a);
          return (
            <MobileRecordCard
              key={a.id}
              title={a.managementNo}
              subtitle={`${a.breed} · ${a.gender || "성별미상"}`}
              onClick={() => openEdit(a)}
              badge={
                <>
                  {sold ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                      분양완료
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      보유중
                    </span>
                  )}
                  {aftercare ? (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800">
                      사후
                    </span>
                  ) : null}
                </>
              }
              meta={[
                {
                  label: "분양일",
                  value: a.saleDate ? formatDate(a.saleDate) : "—",
                },
                {
                  label: "고객",
                  value: a.customerName || "—",
                },
                ...(sold && a.animalRegNo
                  ? [{ label: "동물등록", value: a.animalRegNo }]
                  : []),
                {
                  label: sold ? "총판매" : "분양가",
                  value: sold
                    ? formatCurrency(econ.totalSales)
                    : formatCurrency(a.saleAmount) || "—",
                },
                {
                  label: "담당",
                  value: adoptionSellerLabel(data, a),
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
                      remove(a.id);
                    }}
                  >
                    삭제
                  </Button>
                ) : undefined
              }
            />
          );
        })}
        <ListPaginationBar pagination={listPagination} />
      </div>

      <Card className="hidden overflow-hidden md:block">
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
                <th>형태</th>
                <th>동물등록번호</th>
                <th>담당</th>
                <th>고객</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {listPagination.pagedItems.map((a) => {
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
                    <td>{a.saleDate ? adoptionSaleTypeLabel(a.saleType) : "—"}</td>
                    <td className="text-xs">{a.animalRegNo || "—"}</td>
                    <td>{adoptionSellerLabel(data, a)}</td>
                    <td>{a.customerName || "-"}</td>
                    <td>
                      {canWrite ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        onClick={() => openEdit(a)}
                      >
                        수정
                      </Button>
                      ) : (
                        <span className="text-xs text-slate-400">조회</span>
                      )}
                      {canManage ? (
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
        <ListPaginationBar pagination={listPagination} />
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
            <Label>생일</Label>
            <Input
              type="date"
              value={form.birthDate}
              onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
            />
          </div>
          <div>
            <Label>농장이름</Label>
            <Input
              value={form.farmName}
              onChange={(e) => setForm({ ...form, farmName: e.target.value })}
              placeholder="출생·사육 농장"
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
          <IntakeSupplierPicker
            suppliers={data.intakeSuppliers ?? []}
            value={form}
            onChange={setForm}
          />
          <div>
            <Label>장번호</Label>
            <Input
              value={form.cageNo}
              onChange={(e) => setForm({ ...form, cageNo: e.target.value })}
            />
          </div>
          <div>
            <Label>색상</Label>
            <Input
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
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
                용품 {formatCurrency(formEcon.productIncentive)}
                {formEcon.productIncentiveOnRevenue > 0
                  ? ` (마진 ${formatCurrency(formEcon.productIncentiveOnMargin)} + 매출 ${formatCurrency(formEcon.productIncentiveOnRevenue)})`
                  : ""}{" "}
                / 안심{" "}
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
                  saleType: e.target.value ? form.saleType : null,
                  liveBroadcastSale: e.target.value
                    ? form.liveBroadcastSale
                    : false,
                })
              }
            />
          </div>
          <div>
            <Label>분양 형태</Label>
            <Select
              value={form.saleType ?? ""}
              disabled={!form.saleDate}
              onChange={(e) =>
                setForm({
                  ...form,
                  saleType: (e.target.value || null) as AdoptionSaleType | null,
                })
              }
            >
              <option value="">선택</option>
              <option value="visit">방문</option>
              <option value="delivery">배송</option>
            </Select>
          </div>
          <div>
            <Label>동물등록번호</Label>
            <Input
              value={form.animalRegNo}
              disabled={!form.saleDate}
              placeholder={form.saleDate ? "분양 시 등록번호" : "분양일 입력 후 등록"}
              onChange={(e) =>
                setForm({ ...form, animalRegNo: e.target.value })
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
              disabled={!canManage}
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
          <div className="sm:col-span-2">
            <Label>결제 수단</Label>
            <Select
              className="mt-1"
              value={form.paymentMethod ?? ""}
              onChange={(e) => {
                const method = (e.target.value || null) as PaymentMethod | null;
                setForm((f) => ({
                  ...f,
                  paymentMethod: method,
                  paymentCashAmount:
                    method === "cash_card" ? f.paymentCashAmount : 0,
                  paymentCardAmount: 0,
                  paymentTransferAmount: 0,
                }));
              }}
            >
              <option value="">금액 직접 입력(복합)</option>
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
                value={form.paymentCashAmount || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentCashAmount: Number(e.target.value),
                  })
                }
              />
              {formEcon ? (
                <p className="mt-2 text-sm text-slate-700">
                  카드{" "}
                  {formatCurrency(
                    splitCashCard(
                      formEcon.totalSales,
                      form.paymentCashAmount,
                    ).card,
                  )}{" "}
                  · 총판매 {formatCurrency(formEcon.totalSales)}
                </p>
              ) : null}
            </div>
          ) : !form.paymentMethod ? (
            <div className="sm:col-span-2">
              <Label>결제 금액 (카드·현금·계좌)</Label>
              <p className="text-xs text-slate-500">
                수단을 선택하지 않았을 때 금액을 나눠 입력할 수 있습니다.
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <div>
                  <Label>카드</Label>
                  <Input
                    type="number"
                    value={form.paymentCardAmount || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paymentCardAmount: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>현금</Label>
                  <Input
                    type="number"
                    value={form.paymentCashAmount || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paymentCashAmount: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label>계좌이체</Label>
                  <Input
                    type="number"
                    value={form.paymentTransferAmount || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paymentTransferAmount: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <p className="mt-1 text-xs text-slate-600">
              결제 합계 {formatCurrency(adoptionPaymentSplitTotal(form))}
              {formEcon
                ? ` · 총판매 ${formatCurrency(formEcon.totalSales)}`
                : ""}
            </p>
            {formEcon &&
            form.paymentMethod !== "cash_card" &&
            adoptionPaymentSplitTotal(form) > 0 &&
            Math.abs(
              adoptionPaymentSplitTotal(form) - formEcon.totalSales,
            ) > 1 ? (
              <p className="mt-1 text-xs text-amber-700">
                결제 합계와 총판매 금액이 일치하지 않습니다.
              </p>
            ) : null}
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