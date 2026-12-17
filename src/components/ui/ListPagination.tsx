"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import {
  LIST_PAGE_SIZE_OPTIONS,
  type ListPageSize,
  type ListPaginationResult,
} from "@/hooks/useListPagination";

export function ListPaginationBar<T>({
  pagination,
  className,
}: {
  pagination: ListPaginationResult<T>;
  className?: string;
}) {
  return (
    <ListPagination
      className={className}
      totalItems={pagination.totalItems}
      page={pagination.page}
      pageSize={pagination.pageSize}
      totalPages={pagination.totalPages}
      rangeStart={pagination.rangeStart}
      rangeEnd={pagination.rangeEnd}
      onPageChange={pagination.setPage}
      onPageSizeChange={pagination.setPageSize}
    />
  );
}

export function ListPagination({
  totalItems,
  page,
  pageSize,
  totalPages,
  rangeStart,
  rangeEnd,
  onPageChange,
  onPageSizeChange,
  className,
}: {
  totalItems: number;
  page: number;
  pageSize: number;
  totalPages: number;
  rangeStart: number;
  rangeEnd: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: ListPageSize) => void;
  className?: string;
}) {
  if (totalItems === 0) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 ${className ?? ""}`}
      >
        <span>표시할 항목이 없습니다.</span>
        <PageSizeSelect value={pageSize} onChange={onPageSizeChange} />
      </div>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 ${className ?? ""}`}
    >
      <p className="text-xs text-slate-600">
        총{" "}
        <span className="font-semibold tabular-nums text-slate-900">
          {totalItems.toLocaleString("ko-KR")}
        </span>
        건 중{" "}
        <span className="font-medium tabular-nums text-slate-800">
          {rangeStart.toLocaleString("ko-KR")}–{rangeEnd.toLocaleString("ko-KR")}
        </span>
        표시
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <PageSizeSelect value={pageSize} onChange={onPageSizeChange} />
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="이전 페이지"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[4.5rem] text-center text-xs font-medium tabular-nums text-slate-700">
            {page} / {totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="다음 페이지"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function PageSizeSelect({
  value,
  onChange,
}: {
  value: number;
  onChange: (size: ListPageSize) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-slate-600">
      <span className="whitespace-nowrap">페이지당</span>
      <Select
        className="w-auto min-w-[4.75rem] py-1.5 text-xs"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) as ListPageSize)}
      >
        {LIST_PAGE_SIZE_OPTIONS.map((n) => (
          <option key={n} value={n}>
            {n}개
          </option>
        ))}
      </Select>
    </label>
  );
}