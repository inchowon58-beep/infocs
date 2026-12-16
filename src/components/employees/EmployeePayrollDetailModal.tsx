"use client";

import { useMemo } from "react";
import { Modal } from "@/components/ui/Modal";
import { buildEmployeePayrollDetail } from "@/lib/employee-payroll-detail";
import {
  formatCurrency,
  formatDate,
  speciesLabel,
} from "@/lib/format";
import type { AppData, Employee } from "@/lib/types";

export function EmployeePayrollDetailModal({
  open,
  employee,
  data,
  year,
  month,
  onClose,
}: {
  open: boolean;
  employee: Employee | null;
  data: AppData;
  year: number;
  month: number;
  onClose: () => void;
}) {
  const detail = useMemo(() => {
    if (!employee) return null;
    return buildEmployeePayrollDetail(data, employee, year, month);
  }, [data, employee, year, month]);

  if (!employee || !detail) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`${employee.name} · ${year}년 ${month}월 급여 상세`}
    >
      <div className="space-y-5 text-sm">
        <section className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-500">월 기본급</p>
            <p className="text-lg font-semibold">
              {formatCurrency(detail.baseSalaryMonthly)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">일할 기본급 (오늘 기준)</p>
            <p className="text-lg font-semibold">
              {formatCurrency(detail.proratedBase)}
            </p>
          </div>
        </section>

        <section>
          <h3 className="font-semibold text-slate-900">인센티브 내역</h3>
          <ul className="mt-2 space-y-1 text-slate-700">
            <li className="flex justify-between gap-4">
              <span>분양 (마진 %)</span>
              <span>{formatCurrency(detail.incentiveAdoption)}</span>
            </li>
            <li className="flex justify-between gap-4">
              <span>용품 (마진 %)</span>
              <span>{formatCurrency(detail.incentiveProduct)}</span>
            </li>
            <li className="flex justify-between gap-4">
              <span>안심메디컬</span>
              <span>{formatCurrency(detail.incentiveSafeMedical)}</span>
            </li>
            <li className="flex justify-between gap-4 border-t border-slate-200 pt-1">
              <span>건별 합계</span>
              <span className="font-medium">
                {formatCurrency(detail.incentiveDealTotal)}
              </span>
            </li>
            <li className="flex justify-between gap-4">
              <span>{detail.otherIncentiveDescription}</span>
              <span>{formatCurrency(detail.incentiveOther)}</span>
            </li>
            {detail.promotionMonthlyBonus > 0 ? (
              <li className="flex justify-between gap-4">
                <span>프로모션 (라이브 월간)</span>
                <span>{formatCurrency(detail.promotionMonthlyBonus)}</span>
              </li>
            ) : null}
            <li className="flex justify-between gap-4 border-t border-slate-200 pt-1 font-semibold">
              <span>인센티브 합계</span>
              <span>{formatCurrency(detail.incentiveTotal)}</span>
            </li>
            <li className="flex justify-between gap-4">
              <span>수동 조정</span>
              <span>{formatCurrency(detail.manualAdjustment)}</span>
            </li>
          </ul>
        </section>

        <section className="rounded-md border-2 border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs font-medium text-emerald-800">예상 총 급여</p>
          <p className="mt-1 text-2xl font-bold text-emerald-900">
            {formatCurrency(detail.totalGross)}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            일할 기본급 + 인센티브 + 수동조정
          </p>
        </section>

        <section>
          <h3 className="font-semibold">
            분양 {detail.adoptions.length}건
          </h3>
          {detail.adoptions.length === 0 ? (
            <p className="mt-1 text-slate-500">해당 월 실적 없음</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="data-table min-w-full text-xs">
                <thead>
                  <tr>
                    <th>분양일</th>
                    <th>번호</th>
                    <th>구분</th>
                    <th>매출</th>
                    <th>분양인센</th>
                    <th>용품인센</th>
                    <th>안심인센</th>
                    <th>합계</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.adoptions.map(({ record, economics }) => (
                    <tr key={record.id}>
                      <td>{formatDate(record.saleDate!)}</td>
                      <td>{record.managementNo}</td>
                      <td>{speciesLabel(record.species)}</td>
                      <td>{formatCurrency(record.saleAmount)}</td>
                      <td>{formatCurrency(economics.adoptionIncentive)}</td>
                      <td>{formatCurrency(economics.productIncentive)}</td>
                      <td>{formatCurrency(economics.safeMedicalIncentive)}</td>
                      <td className="font-medium">
                        {formatCurrency(economics.totalIncentive)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="font-semibold">호텔 {detail.hotels.length}건</h3>
            {detail.hotels.length === 0 ? (
              <p className="mt-1 text-slate-500">없음</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-slate-700">
                {detail.hotels.map((h) => (
                  <li key={h.id}>
                    {formatDate(h.checkIn)} · {h.petName}{" "}
                    {formatCurrency(h.totalAmount)}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="font-semibold">파양 {detail.surrenders.length}건</h3>
            {detail.surrenders.length === 0 ? (
              <p className="mt-1 text-slate-500">없음</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-slate-700">
                {detail.surrenders.map((s) => (
                  <li key={s.id}>
                    {formatDate(s.intakeDate)} · {s.petName} (
                    {speciesLabel(s.species)}) 관리비{" "}
                    {formatCurrency(s.managementFee)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}