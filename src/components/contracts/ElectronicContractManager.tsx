"use client";

import { useMemo, useState } from "react";
import { MonthSelector } from "@/components/MonthSelector";
import { useSession, useStaffProfile } from "@/components/layout/AppShell";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import { ContractCreateModal } from "@/components/contracts/ContractCreateModal";
import { ContractDocumentView } from "@/components/contracts/ContractDocumentView";
import { ContractVendorPanel } from "@/components/contracts/ContractVendorPanel";
import { ContractSignLinkPanel } from "@/components/contracts/ContractSignLinkPanel";
import { SignaturePad } from "@/components/contracts/SignaturePad";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import { useListPagination } from "@/hooks/useListPagination";
import { isInMonth } from "@/lib/calculations";
import {
  contractStatusLabel,
  kindLabel,
  previewTemplateBody,
} from "@/lib/contracts";
import { formatDate } from "@/lib/format";
import { resolveSignatureForSave } from "@/lib/contract-assets-client";
import { printContractFromPage } from "@/lib/print-contract";
import { canWriteOperational } from "@/lib/permissions";
import type {
  ContractDocument,
  ContractTemplate,
} from "@/lib/types";

type Tab = "documents" | "templates";

export function ElectronicContractManager() {
  const user = useSession();
  const staff = useStaffProfile();
  const canWrite = canWriteOperational(user, staff);
  const canEditTemplates = user?.role === "master" || user?.role === "manager";
  const canEditVendor = canEditTemplates;
  const { data, ready, commit } = useAppData();

  const now = new Date();
  const [tab, setTab] = useState<Tab>("documents");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<ContractDocument | null>(null);
  const [templateModal, setTemplateModal] = useState<ContractTemplate | null>(
    null,
  );

  const filteredDocuments = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return [...data.contractDocuments]
      .filter((d) => {
        if (!isInMonth(d.createdAt, year, month)) return false;
        if (statusFilter !== "all" && d.status !== statusFilter) return false;
        if (!q) return true;
        return (
          d.title.toLowerCase().includes(q) ||
          d.customerName.toLowerCase().includes(q) ||
          d.customerPhone.includes(q)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, [data, search, statusFilter, year, month]);

  const listPagination = useListPagination(filteredDocuments);

  const activeTemplates = useMemo(() => {
    if (!data) return [];
    return data.contractTemplates.filter((t) => t.isActive);
  }, [data]);

  function handleCreateCommit(
    next: Parameters<typeof commit>[0],
    doc?: ContractDocument,
  ) {
    commit(next);
    if (doc) {
      setCreateOpen(false);
      setDetail(doc);
    }
  }

  function updateDocument(next: ContractDocument) {
    if (!data || !canWrite) return;
    commit({
      ...data,
      contractDocuments: data.contractDocuments.map((d) =>
        d.id === next.id ? next : d,
      ),
    });
    setDetail(next);
  }

  function markSent(doc: ContractDocument) {
    updateDocument({
      ...doc,
      status: "sent",
      sentAt: new Date().toISOString(),
    });
  }

  async function applySignature(doc: ContractDocument, dataUrl: string) {
    try {
      const signatureDataUrl = await resolveSignatureForSave(doc.id, dataUrl);
      updateDocument({
        ...doc,
        signatureDataUrl,
        status: "signed",
        signedAt: new Date().toISOString(),
      });
    } catch (e) {
      window.alert(
        e instanceof Error ? e.message : "서명 이미지를 서버에 올리지 못했습니다.",
      );
    }
  }

  function voidDoc(doc: ContractDocument) {
    updateDocument({ ...doc, status: "void" });
  }

  async function refreshDetailFromServer(docId: string) {
    try {
      const res = await fetch("/api/app-data", { credentials: "include" });
      const json = (await res.json()) as {
        data?: import("@/lib/types").AppData;
        error?: string;
      };
      if (!res.ok || !json.data) return;
      commit(json.data);
      const fresh = json.data.contractDocuments.find((d) => d.id === docId);
      if (fresh) setDetail(fresh);
    } catch {
      /* ignore */
    }
  }

  function saveTemplate(form: ContractTemplate) {
    if (!data || !canEditTemplates) return;
    const updated = {
      ...form,
      updatedAt: new Date().toISOString(),
    };
    const exists = data.contractTemplates.some((t) => t.id === form.id);
    commit({
      ...data,
      contractTemplates: exists
        ? data.contractTemplates.map((t) => (t.id === form.id ? updated : t))
        : [...data.contractTemplates, updated],
    });
    setTemplateModal(null);
  }

  if (!ready || !data || !user) {
    return <p className="p-6 text-sm text-slate-500">불러오는 중…</p>;
  }

  return (
  <div className="space-y-4">
    <header className="space-y-1">
      <h1 className="text-xl font-semibold text-slate-900">전자계약서</h1>
      <p className="text-sm text-slate-500">
        분양은 재고(미분양)에서 선택하고, 파양·호텔은 각 메뉴에 등록된 건을
        연결합니다. 사업자 정보는 아래에 한 번만 등록하면 계약서에 자동
        반영됩니다.
      </p>
    </header>

    <ContractVendorPanel
      data={data}
      vendor={data.contractVendor}
      canEdit={canEditVendor}
      onSave={(next, vendor) => commit({ ...next, contractVendor: vendor })}
    />

    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant={tab === "documents" ? "primary" : "secondary"}
        onClick={() => setTab("documents")}
      >
        계약 목록
      </Button>
      <Button
        type="button"
        size="sm"
        variant={tab === "templates" ? "primary" : "secondary"}
        onClick={() => setTab("templates")}
      >
        양식 관리
      </Button>
    </div>

    {tab === "documents" ? (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div>
            <Label>작성월</Label>
            <MonthSelector
              year={year}
              month={month}
              onChange={(y, m) => {
                setYear(y);
                setMonth(m);
              }}
            />
          </div>
          <div className="flex-1 min-w-[12rem]">
            <Label>검색</Label>
            <Input
              placeholder="고객명·연락처·제목"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-40">
            <Label>상태</Label>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">전체</option>
              <option value="draft">작성중</option>
              <option value="sent">발송·대기</option>
              <option value="signed">서명완료</option>
              <option value="void">취소</option>
            </Select>
          </div>
          {canWrite ? (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              새 계약서
            </Button>
          ) : null}
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto p-4 pb-0">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-slate-500">
                  <th className="py-2 pr-2">작성일</th>
                  <th className="py-2 pr-2">구분</th>
                  <th className="py-2 pr-2">제목</th>
                  <th className="py-2 pr-2">고객</th>
                  <th className="py-2 pr-2">상태</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {listPagination.pagedItems.map((d) => (
                  <tr key={d.id} className="border-b border-slate-100">
                    <td className="py-2 pr-2 whitespace-nowrap">
                      {formatDate(d.createdAt.slice(0, 10))}
                    </td>
                    <td className="py-2 pr-2">{kindLabel(d.kind)}</td>
                    <td className="py-2 pr-2">{d.title}</td>
                    <td className="py-2 pr-2">
                      {d.customerName || "—"}
                      <span className="block text-xs text-slate-500">
                        {d.customerPhone}
                      </span>
                    </td>
                    <td className="py-2 pr-2">
                      {contractStatusLabel(d.status)}
                    </td>
                    <td className="py-2 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setDetail(d)}
                      >
                        열기
                      </Button>
                    </td>
                  </tr>
                ))}
                {filteredDocuments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      해당 월에 계약서가 없습니다.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <ListPaginationBar pagination={listPagination} />
        </Card>
      </div>
    ) : (
      <Card className="space-y-4 p-4">
        {!canEditTemplates ? (
          <p className="text-sm text-slate-500">
            양식 수정은 관리자·마스터만 가능합니다.
          </p>
        ) : null}
        <div className="space-y-3">
          {data.contractTemplates.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3"
            >
              <div>
                <p className="font-medium">{t.title}</p>
                <p className="text-xs text-slate-500">
                  {kindLabel(t.kind)} · {t.isActive ? "사용" : "비활성"}
                </p>
              </div>
              {canEditTemplates ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setTemplateModal({ ...t })}
                >
                  편집
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setTemplateModal({ ...t })}
                >
                  보기
                </Button>
              )}
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          본문에 {"{{고객명}}"}, {"{{금액요약}}"}, {"{{입실일}}"} 등 변수를 넣으면
          연결 건 정보로 자동 채워집니다.
        </p>
      </Card>
    )}

    <ContractCreateModal
      open={createOpen}
      onClose={() => setCreateOpen(false)}
      data={data}
      user={user}
      activeTemplates={activeTemplates}
      onCommit={handleCreateCommit}
    />

    <Modal
      open={!!detail}
      onClose={() => setDetail(null)}
      title={detail?.title ?? "계약서"}
      wide
    >
      {detail ? (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap gap-2 text-xs text-slate-500">
            <span>상태: {contractStatusLabel(detail.status)}</span>
            {detail.sentAt ? (
              <span>발송: {formatDate(detail.sentAt.slice(0, 10))}</span>
            ) : null}
            {detail.signedAt ? (
              <span>서명: {formatDate(detail.signedAt.slice(0, 10))}</span>
            ) : null}
          </div>
          <div className="no-print flex flex-wrap items-center justify-end gap-2">
            {!detail.signatureDataUrl ? (
              <span className="text-xs text-amber-700">
                서명 후 「서명 적용」을 누르면 인쇄에 포함됩니다.
              </span>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => printContractFromPage()}
            >
              인쇄 / PDF
            </Button>
          </div>
          <ContractDocumentView
            document={detail}
            vendor={data.contractVendor}
            documentNo={detail.id.slice(0, 8).toUpperCase()}
            className="max-h-[min(58vh,520px)]"
          />
          <div className="no-print">
            <Label>메모</Label>
            <Textarea
              value={detail.notes}
              disabled={!canWrite}
              onChange={(e) =>
                setDetail({ ...detail, notes: e.target.value })
              }
              rows={2}
            />
            {canWrite ? (
              <Button
                type="button"
                className="mt-2"
                size="sm"
                variant="secondary"
                onClick={() => updateDocument(detail)}
              >
                메모 저장
              </Button>
            ) : null}
          </div>
          <div className="no-print space-y-4">
            {canWrite ? (
              <ContractSignLinkPanel
                contract={detail}
                tenantId={user?.tenantId}
                onContractUpdated={(doc) => updateDocument(doc)}
              />
            ) : null}
            {canWrite ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void refreshDetailFromServer(detail.id)}
              >
                서명 상태 새로고침
              </Button>
            ) : null}
            {canWrite && detail.status === "draft" ? (
              <Button type="button" onClick={() => markSent(detail)}>
                고객 확인·발송 처리 (대면만)
              </Button>
            ) : null}
            {canWrite &&
            (detail.status === "draft" || detail.status === "sent") ? (
              <SignaturePad onSave={(url) => applySignature(detail, url)} />
            ) : null}
            {canWrite && detail.status !== "void" && detail.status !== "signed" ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => voidDoc(detail)}
              >
                계약 취소
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>

    <Modal
      open={!!templateModal}
      onClose={() => setTemplateModal(null)}
      title={templateModal?.title ?? "양식"}
      wide
    >
      {templateModal ? (
        <TemplateForm
          initial={templateModal}
          vendorSnapshot={data.contractVendor}
          readOnly={!canEditTemplates}
          onSave={saveTemplate}
          onClose={() => setTemplateModal(null)}
        />
      ) : null}
    </Modal>
  </div>
  );
}

function TemplateForm({
  initial,
  vendorSnapshot,
  readOnly,
  onSave,
  onClose,
}: {
  initial: ContractTemplate;
  vendorSnapshot: import("@/lib/types").ContractVendorInfo;
  readOnly: boolean;
  onSave: (t: ContractTemplate) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState(initial);
  const previewBody = previewTemplateBody(form.body);
  const previewDoc = {
    title: form.title,
    kind: form.kind,
    bodyRendered: previewBody,
    customerName: "홍길동",
    customerPhone: "010-1234-5678",
    customerAddress: "서울특별시 ○○구 ○○로 00",
    amountSummary: "₩1,500,000",
    createdAt: new Date().toISOString(),
    status: "draft" as const,
    signatureDataUrl: null as string | null,
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
      <div>
        <Label>제목</Label>
        <Input
          value={form.title}
          disabled={readOnly}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
      </div>
      <div>
        <Label>본문 (조문)</Label>
        <p className="mb-2 text-xs text-slate-500">
          `제 1 조 (제목)` 형식으로 작성하면 계약서 화면에 조항별로 표시됩니다.
          치환: {"{{고객명}}"}, {"{{금액요약}}"} 등
        </p>
        <Textarea
          value={form.body}
          disabled={readOnly}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          rows={14}
          className="font-mono text-xs leading-relaxed"
        />
      </div>
        </div>
        <div>
          <Label>미리보기</Label>
          <ContractDocumentView
            document={previewDoc}
            vendor={vendorSnapshot}
            variant="compact"
            className="mt-2 max-h-[min(70vh,560px)]"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          id="tpl-active"
          type="checkbox"
          disabled={readOnly}
          checked={form.isActive}
          onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
        />
        <Label htmlFor="tpl-active">사용 중</Label>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          닫기
        </Button>
        {!readOnly ? (
          <Button type="button" onClick={() => onSave(form)}>
            저장
          </Button>
        ) : null}
      </div>
    </div>
  );
}