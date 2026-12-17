"use client";

import { Modal } from "@/components/ui/Modal";
import { EmployeePayrollDetailView } from "@/components/employees/EmployeePayrollDetailView";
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
  if (!employee) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`${employee.name} · ${year}년 ${month}월 급여 상세`}
    >
      <EmployeePayrollDetailView
        employee={employee}
        data={data}
        year={year}
        month={month}
      />
    </Modal>
  );
}