"use client";

import { useCallback, useEffect, useState } from "react";
import { ContractDocumentView } from "@/components/contracts/ContractDocumentView";
import { SignaturePad } from "@/components/contracts/SignaturePad";
import { formatDate } from "@/lib/format";
import type { ContractDocument, ContractVendorInfo } from "@/lib/types";

type SignApiResponse = {
  contract: Pick<
    ContractDocument,
    | "title"
    | "kind"
    | "bodyRendered"
    | "customerName"
    | "customerPhone"
    | "customerAddress"
    | "amountSummary"
    | "createdAt"
    | "status"
    | "signatureDataUrl"
    | "signedAt"
  >;
  documentNo: string;
  vendor: ContractVendorInfo;
  canSign: boolean;
  expiresAt: string | null;
};

function signApiPath(token: string, tenantId?: string): string {
  if (tenantId) {
    return `/api/sign/${encodeURIComponent(tenantId)}/${encodeURIComponent(token)}`;
  }
  return `/api/sign/${encodeURIComponent(token)}`;
}

export function ContractCustomerSignPage({
  token,
  tenantId,
}: {
  token: string;
  tenantId?: string;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<SignApiResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(signApiPath(token, tenantId));
      const json = (await res.json()) as SignApiResponse & { error?: string };
      if (!res.ok) {
        setError(json.error ?? "계약서를 불러오지 못했습니다.");
        setPayload(null);
        return;
      }
      setPayload(json);
      setDone(!!json.contract.signatureDataUrl);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, [token, tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitSignature(signatureDataUrl: string) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(signApiPath(token, tenantId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signatureDataUrl }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "서명 저장에 실패했습니다.");
        return;
      }
      setDone(true);
      await load();
    } catch {
      setError("네트워크 오류로 서명을 저장하지 못했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <p className="py-16 text-center text-sm text-slate-600">계약서 불러오는 중…</p>
    );
  }

  if (error && !payload) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-900">
        {error}
      </div>
    );
  }

  if (!payload) return null;

  const doc = payload.contract;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase">
          전자계약 서명
        </p>
        <h1 className="mt-1 text-xl font-semibold text-slate-900">{doc.title}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {doc.customerName || "고객"}님, 내용을 확인하신 뒤 아래에서 서명해 주세요.
        </p>
        {payload.expiresAt && !done ? (
          <p className="mt-1 text-xs text-slate-500">
            링크 유효기간: {formatDate(payload.expiresAt.slice(0, 10))}까지
          </p>
        ) : null}
        {done ? (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900">
            서명이 완료되어 매장에 저장되었습니다. 감사합니다.
            {doc.signedAt ? (
              <span className="mt-1 block text-xs font-normal text-emerald-800">
                서명일: {formatDate(doc.signedAt.slice(0, 10))}
              </span>
            ) : null}
          </p>
        ) : null}
        {error ? (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
      </header>

      <ContractDocumentView
        document={doc}
        vendor={payload.vendor}
        documentNo={payload.documentNo}
        className="max-h-none"
      />

      {payload.canSign && !done ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">고객 서명</h2>
          <div className="mt-4">
            <SignaturePad
              onSave={submitSignature}
              submitLabel={submitting ? "저장 중…" : "서명 제출"}
              disabled={submitting}
              hint="손가락·스타일러스로 서명한 뒤 「서명 제출」을 눌러 주세요."
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}