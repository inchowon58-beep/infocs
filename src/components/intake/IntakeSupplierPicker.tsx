"use client";

import { applyIntakeSupplier } from "@/lib/intake-suppliers";
import { Input, Label, Select } from "@/components/ui/Input";
import type { AdoptionRecord, IntakeSupplier } from "@/lib/types";

export function IntakeSupplierPicker({
  suppliers,
  value,
  onChange,
  showAddress = false,
}: {
  suppliers: IntakeSupplier[];
  value: AdoptionRecord;
  onChange: (next: AdoptionRecord) => void;
  /** 재고·분양 등록에서는 입고처 주소 미사용 */
  showAddress?: boolean;
}) {
  const sorted = [...suppliers].sort((a, b) =>
    a.name.localeCompare(b.name, "ko"),
  );

  return (
    <>
      <div className="sm:col-span-2">
        <Label>입고처 선택</Label>
        <Select
          value={value.supplierId ?? ""}
          onChange={(e) => {
            const id = e.target.value || null;
            onChange(applyIntakeSupplier(value, id, suppliers));
          }}
        >
          <option value="">직접 입력 / 미연동</option>
          {sorted.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label>입고처명</Label>
        <Input
          value={value.source}
          onChange={(e) =>
            onChange({
              ...value,
              source: e.target.value,
              supplierId: null,
            })
          }
        />
      </div>
      <div>
        <Label>입고처 연락처</Label>
        <Input
          value={value.sourcePhone}
          onChange={(e) =>
            onChange({ ...value, sourcePhone: e.target.value })
          }
        />
      </div>
      {showAddress ? (
        <div className="sm:col-span-2">
          <Label>입고처 주소</Label>
          <Input
            value={value.sourceAddress}
            onChange={(e) =>
              onChange({ ...value, sourceAddress: e.target.value })
            }
          />
        </div>
      ) : null}
    </>
  );
}