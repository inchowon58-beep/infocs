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
    <div className="mb-4 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <MonthSelector year={year} month={month} onChange={onMonthChange} />
        <Input
          className="w-full sm:max-w-xs"
          placeholder="검색 (이름, 연락처, 품종, 번호)"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        <div className="hidden flex-wrap gap-2 sm:flex">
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
        </div>
        {onAdd ? (
          <Button className="min-h-11 w-full sm:w-auto" type="button" onClick={onAdd}>
            {addLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}