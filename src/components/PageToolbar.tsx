"use client";

import { Download } from "lucide-react";
import { MonthSelector } from "@/components/MonthSelector";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function PageToolbar({
  year,
  month,
  onMonthChange,
  search,
  onSearchChange,
  onAdd,
  onExportCsv,
  onExportXlsx,
  addLabel = "등록",
}: {
  year: number;
  month: number;
  onMonthChange: (y: number, m: number) => void;
  search: string;
  onSearchChange: (v: string) => void;
  onAdd?: () => void;
  onExportCsv: () => void;
  onExportXlsx?: () => void;
  addLabel?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <MonthSelector year={year} month={month} onChange={onMonthChange} />
      <Input
        className="max-w-xs"
        placeholder="검색 (이름, 연락처, 품종, 번호)"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      <div className="ml-auto flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" type="button" onClick={onExportCsv}>
          <Download className="mr-1 h-3.5 w-3.5" />
          CSV
        </Button>
        {onExportXlsx ? (
          <Button variant="secondary" size="sm" type="button" onClick={onExportXlsx}>
            <Download className="mr-1 h-3.5 w-3.5" />
            XLSX
          </Button>
        ) : null}
        {onAdd ? (
          <Button size="sm" type="button" onClick={onAdd}>
            {addLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}