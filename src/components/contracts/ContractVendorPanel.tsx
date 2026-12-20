"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import {
  removeStoredContractAsset,
  resolveVendorSealForSave,
} from "@/lib/contract-assets-client";
import { isContractImageDataUrl } from "@/lib/contract-asset-url";
import { defaultContractVendor } from "@/lib/contract-vendor";
import type { AppData, ContractVendorInfo } from "@/lib/types";

type Props = {
  vendor: ContractVendorInfo;
  canEdit: boolean;
  onSave: (next: AppData, vendor: ContractVendorInfo) => void;
  data: AppData;
};

export function ContractVendorPanel({
  vendor,
  canEdit,
  onSave,
  data,
}: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(vendor);

  useEffect(() => {
    setForm(vendor);
  }, [vendor]);

  const filled =
    vendor.tradeName.trim() &&
    vendor.phone.trim() &&
    vendor.address.trim();

  async function save() {
    try {
      const sealDataUrl = await resolveVendorSealForSave(form.sealDataUrl);
      onSave(data, {
        ...defaultContractVendor(),
        ...form,
        tradeName: form.tradeName.trim() || "샘플 매장",
        sealDataUrl,
      });
      setOpen(false);
    } catch (e) {
      window.alert(
        e instanceof Error ? e.message : "도장 이미지를 서버에 올리지 못했습니다.",
      );
    }
  }

  function onSealFile(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      window.alert("이미지 파일(PNG, JPG 등)만 등록할 수 있습니다.");
      return;
    }
    if (file.size > 2_000_000) {
      window.alert("도장 이미지는 2MB 이하로 올려 주세요.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result;
      if (typeof url === "string") {
        setForm((f) => ({ ...f, sealDataUrl: url }));
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <Card className="p-4">
      <h2 className="flex flex-wrap items-center justify-between gap-2 text-base font-semibold text-slate-900">
        사업자 정보 (갑)
        {!filled ? (
          <span className="text-xs font-normal text-amber-700">
            계약서에 자동 반영됩니다 — 먼저 등록해 주세요.
          </span>
        ) : (
          <span className="text-xs font-normal text-slate-500">
            저장된 정보가 모든 계약서에 표시됩니다.
          </span>
        )}
      </h2>
      {!open ? (
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <dl className="grid gap-1 text-sm text-slate-700 sm:grid-cols-2 sm:gap-x-6">
            <div>
              <dt className="text-xs text-slate-500">상호</dt>
              <dd className="font-medium">{vendor.tradeName || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">대표자</dt>
              <dd>{vendor.representative || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">사업자등록번호</dt>
              <dd>{vendor.registrationNo || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">전화</dt>
              <dd>{vendor.phone || "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">주소</dt>
              <dd>{vendor.address || "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">도장</dt>
              <dd>
                {vendor.sealDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={vendor.sealDataUrl}
                    alt="사업자 도장"
                    className="mt-1 h-14 w-14 object-contain"
                  />
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>
          {canEdit ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setOpen(true)}
            >
              {filled ? "수정" : "등록"}
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>사업자명(상호)</Label>
              <Input
                value={form.tradeName}
                onChange={(e) =>
                  setForm({ ...form, tradeName: e.target.value })
                }
                placeholder="매장 상호"
              />
            </div>
            <div>
              <Label>대표자명</Label>
              <Input
                value={form.representative}
                onChange={(e) =>
                  setForm({ ...form, representative: e.target.value })
                }
              />
            </div>
            <div>
              <Label>사업자등록번호</Label>
              <Input
                value={form.registrationNo}
                onChange={(e) =>
                  setForm({ ...form, registrationNo: e.target.value })
                }
                placeholder="000-00-00000"
              />
            </div>
            <div>
              <Label>전화번호</Label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>사업장 주소</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>사업자 도장 이미지</Label>
              <p className="mb-2 text-xs text-slate-500">
                PNG·JPG 권장 (2MB 이하). 저장 시 Supabase Storage에 올라가며
                계약서 갑(인)란에 표시됩니다.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="max-w-full text-sm"
                  onChange={(e) => {
                    onSealFile(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
                {form.sealDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.sealDataUrl}
                    alt="도장 미리보기"
                    className="h-16 w-16 rounded-lg border border-slate-200 bg-white object-contain p-1"
                  />
                ) : null}
                {form.sealDataUrl ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (
                        form.sealDataUrl &&
                        !isContractImageDataUrl(form.sealDataUrl)
                      ) {
                        void removeStoredContractAsset(form.sealDataUrl);
                      }
                      setForm({ ...form, sealDataUrl: null });
                    }}
                  >
                    도장 삭제
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={save}>
              저장
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setForm(vendor);
                setOpen(false);
              }}
            >
              취소
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}