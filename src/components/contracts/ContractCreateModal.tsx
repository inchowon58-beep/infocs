"use client";

import { clsx } from "clsx";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input, Label, Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  buildAdoptionContractValues,
  buildHotelContractValues,
  buildSurrenderContractValues,
  createDocumentFromTemplate,
} from "@/lib/contracts";
import { formatDate } from "@/lib/format";
import { newId } from "@/lib/store/storage";
import type {
  AppData,
  ContractDocument,
  ContractKind,
  ContractTemplate,
  SessionUser,
  Species,
} from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  data: AppData;
  user: SessionUser;
  activeTemplates: ContractTemplate[];
  onCommit: (next: AppData, doc?: ContractDocument) => void;
};

export function ContractCreateModal({
  open,
  onClose,
  data,
  user,
  activeTemplates,
  onCommit,
}: Props) {
  const [createKind, setCreateKind] = useState<ContractKind>("adoption");
  const [adoptionSpecies, setAdoptionSpecies] = useState<Species>("dog");
  const [createTemplateId, setCreateTemplateId] = useState("");
  const [linkSearch, setLinkSearch] = useState("");
  const [createLinkId, setCreateLinkId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");

  useEffect(() => {
    if (!open) return;
    const tpl =
      activeTemplates.find((t) => t.kind === "adoption") ?? activeTemplates[0];
    setCreateKind(tpl?.kind ?? "adoption");
    setCreateTemplateId(tpl?.id ?? "");
    setAdoptionSpecies("dog");
    setLinkSearch("");
    setCreateLinkId("");
    setCustomerName("");
    setCustomerPhone("");
    setCustomerAddress("");
  }, [open, activeTemplates]);

  useEffect(() => {
    const tpl = activeTemplates.find((t) => t.kind === createKind);
    if (tpl) setCreateTemplateId(tpl.id);
    setCreateLinkId("");
    setLinkSearch("");
    setCustomerName("");
    setCustomerPhone("");
    setCustomerAddress("");
  }, [createKind, activeTemplates]);

  const stockRows = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    return data.adoptions
      .filter((a) => a.species === adoptionSpecies && !a.saleDate)
      .filter((a) => {
        if (!q) return true;
        return (
          a.managementNo.toLowerCase().includes(q) ||
          a.breed.toLowerCase().includes(q) ||
          a.cageNo.toLowerCase().includes(q) ||
          a.color.toLowerCase().includes(q) ||
          a.gender.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.intakeDate.localeCompare(a.intakeDate));
  }, [data.adoptions, adoptionSpecies, linkSearch]);

  const surrenderRows = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    return data.surrenders
      .filter((s) => {
        if (!q) return true;
        return (
          s.petName.toLowerCase().includes(q) ||
          s.breed.toLowerCase().includes(q) ||
          s.prevGuardianName.toLowerCase().includes(q) ||
          s.prevGuardianPhone.includes(q)
        );
      })
      .sort((a, b) => b.intakeDate.localeCompare(a.intakeDate));
  }, [data.surrenders, linkSearch]);

  const hotelRows = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    return data.hotels
      .filter((h) => {
        if (!q) return true;
        return (
          h.petName.toLowerCase().includes(q) ||
          h.guardianName.toLowerCase().includes(q) ||
          h.guardianPhone.includes(q) ||
          h.breed.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  }, [data.hotels, linkSearch]);

  const adoptionReady =
    createKind !== "adoption" ||
    (createLinkId && customerName.trim().length > 0);

  function saveDraft() {
    const template = data.contractTemplates.find((t) => t.id === createTemplateId);
    if (!template || !createLinkId) return;

    let values: Record<string, string>;
    let adoptionId: string | null = null;
    let surrenderId: string | null = null;
    let hotelId: string | null = null;

    if (template.kind === "adoption") {
      const rec = data.adoptions.find((a) => a.id === createLinkId);
      if (!rec || !customerName.trim()) return;
      values = buildAdoptionContractValues(data, rec, {
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
      });
      adoptionId = rec.id;
    } else if (template.kind === "surrender") {
      const rec = data.surrenders.find((s) => s.id === createLinkId);
      if (!rec) return;
      values = buildSurrenderContractValues(rec);
      surrenderId = rec.id;
    } else {
      const rec = data.hotels.find((h) => h.id === createLinkId);
      if (!rec) return;
      values = buildHotelContractValues(rec);
      hotelId = rec.id;
    }

    const doc = createDocumentFromTemplate(
      template,
      values,
      {
        adoptionId,
        surrenderId,
        hotelId,
        createdByUsername: user.username,
      },
      newId(),
      newId(),
    );

    onCommit(
      {
        ...data,
        contractDocuments: [...data.contractDocuments, doc],
      },
      doc,
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="새 계약서" wide>
      <div className="space-y-4">
        <div>
          <Label>업무 구분</Label>
          <Select
            value={createKind}
            onChange={(e) => setCreateKind(e.target.value as ContractKind)}
          >
            <option value="adoption">분양 (재고)</option>
            <option value="surrender">파양</option>
            <option value="hotel">호텔</option>
          </Select>
        </div>

        <div>
          <Label>양식</Label>
          <Select
            value={createTemplateId}
            onChange={(e) => setCreateTemplateId(e.target.value)}
          >
            {activeTemplates
              .filter((t) => t.kind === createKind)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
          </Select>
        </div>

        {createKind === "adoption" ? (
          <>
            <div>
              <Label>재고 종류</Label>
              <div className="mt-1 flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={adoptionSpecies === "dog" ? "primary" : "secondary"}
                  onClick={() => {
                    setAdoptionSpecies("dog");
                    setCreateLinkId("");
                  }}
                >
                  강아지
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={adoptionSpecies === "cat" ? "primary" : "secondary"}
                  onClick={() => {
                    setAdoptionSpecies("cat");
                    setCreateLinkId("");
                  }}
                >
                  고양이
                </Button>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                재고관리와 동일합니다. 이미 분양 완료된 건은 표시되지 않습니다.
              </p>
            </div>
            <div>
              <Label>재고 검색</Label>
              <Input
                placeholder="관리번호, 품종, 장번호, 색상, 성별"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
              />
            </div>
            <LinkList
              emptyLabel="미분양 재고가 없습니다. 재고관리에서 입고 등록해 주세요."
              rows={stockRows.map((a) => ({
                id: a.id,
                title: a.managementNo || a.breed,
                sub: [
                  a.breed,
                  a.gender,
                  a.cageNo ? `장 ${a.cageNo}` : "",
                  a.color,
                  `입고 ${formatDate(a.intakeDate)}`,
                ]
                  .filter(Boolean)
                  .join(" · "),
              }))}
              selectedId={createLinkId}
              onSelect={setCreateLinkId}
            />
            {createLinkId ? (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                분양 계약 고객(을) 정보 — 재고에는 없으므로 여기서 입력합니다.
              </p>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>고객명 (필수)</Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  disabled={!createLinkId}
                />
              </div>
              <div>
                <Label>연락처</Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  disabled={!createLinkId}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>주소</Label>
                <Input
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  disabled={!createLinkId}
                />
              </div>
            </div>
          </>
        ) : null}

        {createKind === "surrender" ? (
          <>
            <p className="text-xs text-slate-500">
              파양관리에 등록된 건 목록입니다. 먼저 파양관리에서 접수한 뒤
              선택하세요.
            </p>
            <div>
              <Label>검색</Label>
              <Input
                placeholder="반려동물명, 품종, 보호자명, 연락처"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
              />
            </div>
            <LinkList
              emptyLabel="등록된 파양 건이 없습니다."
              rows={surrenderRows.map((s) => ({
                id: s.id,
                title: s.petName,
                sub: `${s.prevGuardianName} · ${formatDate(s.intakeDate)}`,
              }))}
              selectedId={createLinkId}
              onSelect={setCreateLinkId}
            />
          </>
        ) : null}

        {createKind === "hotel" ? (
          <>
            <p className="text-xs text-slate-500">
              호텔관리에 등록된 건 목록입니다.
            </p>
            <div>
              <Label>검색</Label>
              <Input
                placeholder="반려동물명, 보호자, 연락처, 품종"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
              />
            </div>
            <LinkList
              emptyLabel="등록된 호텔 건이 없습니다."
              rows={hotelRows.map((h) => ({
                id: h.id,
                title: h.petName,
                sub: `${h.guardianName} · 입실 ${formatDate(h.checkIn)}`,
              }))}
              selectedId={createLinkId}
              onSelect={setCreateLinkId}
            />
          </>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            onClick={saveDraft}
            disabled={!createLinkId || !createTemplateId || !adoptionReady}
          >
            초안 저장
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function LinkList({
  rows,
  selectedId,
  onSelect,
  emptyLabel,
}: {
  rows: { id: string; title: string; sub: string }[];
  selectedId: string;
  onSelect: (id: string) => void;
  emptyLabel: string;
}) {
  return (
    <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200">
      {rows.length === 0 ? (
        <p className="p-4 text-center text-sm text-slate-500">{emptyLabel}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onSelect(r.id)}
                className={clsx(
                  "flex w-full flex-col items-start px-4 py-3 text-left text-sm transition-colors",
                  selectedId === r.id
                    ? "bg-indigo-50 ring-1 ring-inset ring-indigo-200"
                    : "hover:bg-slate-50",
                )}
              >
                <span className="font-medium text-slate-900">{r.title}</span>
                <span className="text-xs text-slate-500">{r.sub}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}