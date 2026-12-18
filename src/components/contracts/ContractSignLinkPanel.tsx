"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { buildCustomerSignUrl, SIGN_LINK_TTL_DAYS } from "@/lib/contract-sign";
import { formatDate } from "@/lib/format";
import type { ContractDocument } from "@/lib/types";

type Props = {
  contract: ContractDocument;
  tenantId?: string;
  onContractUpdated: (doc: ContractDocument) => void;
};

export function ContractSignLinkPanel({
  contract,
  tenantId,
  onContractUpdated,
}: Props) {
  const [url, setUrl] = useState<string | null>(() =>
    contract.signToken && typeof window !== "undefined"
      ? buildCustomerSignUrl(
          contract.signToken,
          window.location.origin,
          tenantId,
        )
      : null,
  );
  const [expiresAt, setExpiresAt] = useState<string | null>(
    contract.signTokenExpiresAt,
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function createLink(regenerate: boolean) {
    setLoading(true);
    setMessage(null);
    setCopied(false);
    try {
      const res = await fetch("/api/contracts/sign-link", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractId: contract.id, regenerate }),
      });
      const json = (await res.json()) as {
        url?: string;
        contract?: ContractDocument;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setMessage(json.error ?? "링크를 만들지 못했습니다.");
        return;
      }
      setUrl(json.url ?? null);
      setExpiresAt(json.expiresAt ?? null);
      if (json.contract) onContractUpdated(json.contract);
      setMessage("링크가 생성되었습니다. 카카오톡·문자로 고객에게 보내 주세요.");
    } catch {
      setMessage("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  async function copyUrl() {
    const target = url;
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage("복사에 실패했습니다. 주소를 직접 선택해 복사해 주세요.");
    }
  }

  if (contract.status === "signed" && contract.signatureDataUrl) {
    return (
      <p className="text-sm text-emerald-800">
        고객 서명이 완료되었습니다.
        {contract.signedAt
          ? ` (${formatDate(contract.signedAt.slice(0, 10))})`
          : null}
      </p>
    );
  }

  if (contract.status === "void") return null;

  return (
    <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">고객 서명 링크</h3>
        <p className="mt-1 text-xs text-slate-600">
          링크를 고객에게 보내면 휴대폰에서 계약 확인·서명 후 서버에 자동 저장됩니다.
          (유효기간 {SIGN_LINK_TTL_DAYS}일, Supabase 설정 필요)
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          disabled={loading}
          onClick={() => createLink(false)}
        >
          {contract.signToken ? "링크 다시 받기" : "서명 링크 만들기"}
        </Button>
        {contract.signToken ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => createLink(true)}
          >
            새 링크로 재발급
          </Button>
        ) : null}
      </div>

      {url ? (
        <div className="space-y-2">
          <Label>고객에게 보낼 주소</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input readOnly value={url} className="font-mono text-xs" />
            <Button type="button" size="sm" variant="secondary" onClick={copyUrl}>
              {copied ? "복사됨" : "복사"}
            </Button>
          </div>
          {expiresAt ? (
            <p className="text-xs text-slate-500">
              만료: {formatDate(expiresAt.slice(0, 10))}
            </p>
          ) : null}
        </div>
      ) : null}

      {message ? <p className="text-xs text-slate-700">{message}</p> : null}
    </div>
  );
}