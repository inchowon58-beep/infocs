"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label, Select } from "@/components/ui/Input";
import { formatCurrency } from "@/lib/format";
import type { InterTenantTransfer, InterTenantTransferKind } from "@/lib/types";

type TenantOption = { id: string; name: string };

type Candidate = {
  id: string;
  label: string;
  totalCost?: number;
};

type Props = {
  /** 플랫폼 화면: 전체 이관 + 즉시 실행 */
  platformMode?: boolean;
  /** ERP: 현재 선택 업체 (보내는 쪽 기본값) */
  currentTenantId?: string;
};

const STATUS_LABEL: Record<string, string> = {
  awaiting_approvals: "승인 대기",
  ready: "실행 가능",
  executed: "완료",
  rejected: "거절",
  cancelled: "취소",
};

export function InterTenantTransferManager({
  platformMode = false,
  currentTenantId,
}: Props) {
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [transfers, setTransfers] = useState<InterTenantTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);

  const [kind, setKind] = useState<InterTenantTransferKind>("adoption");
  const [fromTenantId, setFromTenantId] = useState(currentTenantId ?? "");
  const [toTenantId, setToTenantId] = useState("");
  const [sourceRecordId, setSourceRecordId] = useState("");
  const [receiverManagementNo, setReceiverManagementNo] = useState("");
  const [receiverCostAmount, setReceiverCostAmount] = useState(0);
  const [senderRevenue, setSenderRevenue] = useState(0);
  const [receiverRevenue, setReceiverRevenue] = useState(0);
  const [notes, setNotes] = useState("");
  const [executeImmediately, setExecuteImmediately] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadTenants = useCallback(async () => {
    const res = await fetch("/api/tenants");
    if (!res.ok) return;
    const json = (await res.json()) as { tenants?: TenantOption[] };
    setTenants(json.tenants ?? []);
  }, []);

  const loadTransfers = useCallback(async () => {
    const q = platformMode ? "?scope=platform" : "";
    const res = await fetch(`/api/transfers${q}`);
    if (!res.ok) {
      setMessage("이관 목록을 불러오지 못했습니다.");
      return;
    }
    const json = (await res.json()) as { transfers?: InterTenantTransfer[] };
    setTransfers(json.transfers ?? []);
  }, [platformMode]);

  const loadCandidates = useCallback(async () => {
    if (!fromTenantId) {
      setCandidates([]);
      return;
    }
    const res = await fetch(
      `/api/transfers/candidates?fromTenantId=${encodeURIComponent(fromTenantId)}&kind=${kind}`,
    );
    if (!res.ok) {
      setCandidates([]);
      return;
    }
    const json = (await res.json()) as { items?: Candidate[] };
    setCandidates(json.items ?? []);
    setSourceRecordId("");
  }, [fromTenantId, kind]);

  useEffect(() => {
    void loadTenants().finally(() => setLoading(false));
  }, [loadTenants]);

  useEffect(() => {
    void loadTransfers();
  }, [loadTransfers]);

  useEffect(() => {
    void loadCandidates();
  }, [loadCandidates]);

  useEffect(() => {
    if (currentTenantId && !fromTenantId) {
      setFromTenantId(currentTenantId);
    }
  }, [currentTenantId, fromTenantId]);

  const selectedCandidate = candidates.find((c) => c.id === sourceRecordId);

  async function submitRequest() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          fromTenantId,
          toTenantId,
          sourceRecordId,
          receiverManagementNo:
            kind === "adoption" ? receiverManagementNo : undefined,
          receiverCostAmount:
            kind === "adoption" ? receiverCostAmount : undefined,
          senderRevenue,
          receiverRevenue,
          notes,
          executeImmediately: platformMode && executeImmediately,
        }),
      });
      const json = (await res.json()) as { error?: string; transfer?: InterTenantTransfer };
      if (!res.ok) {
        setMessage(json.error ?? "요청 실패");
        return;
      }
      setMessage(
        json.transfer?.status === "executed"
          ? "이관이 완료되었습니다."
          : "이관 요청을 등록했습니다. 상대 업체 마스터 승인 후 실행하세요.",
      );
      setSourceRecordId("");
      setReceiverManagementNo("");
      await loadTransfers();
    } finally {
      setSaving(false);
    }
  }

  async function approve(transfer: InterTenantTransfer, asTenantId: string) {
    const res = await fetch(`/api/transfers/${transfer.id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId: asTenantId }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setMessage(json.error ?? "승인 실패");
      return;
    }
    setMessage("승인했습니다.");
    await loadTransfers();
  }

  async function executeTransfer(id: string) {
    if (!window.confirm("이관을 실행합니다. 재고·파양 데이터가 이동합니다.")) {
      return;
    }
    const res = await fetch(`/api/transfers/${id}/execute`, { method: "POST" });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setMessage(json.error ?? "실행 실패");
      return;
    }
    setMessage("이관을 실행했습니다. ERP 데이터를 새로고침하세요.");
    await loadTransfers();
  }

  async function rejectTransfer(id: string) {
    const reason = window.prompt("거절 사유 (선택)") ?? "";
    const res = await fetch(`/api/transfers/${id}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setMessage(json.error ?? "거절 실패");
      return;
    }
    await loadTransfers();
  }

  if (loading) {
    return <p className="text-sm text-slate-500">로딩 중…</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-heading">업체 간 이관</h1>
        <p className="mt-1 text-sm text-slate-600">
          미분양 재고·파양만 이관합니다. 받는 업체는{" "}
          <strong>새 관리번호</strong>로 입고되며, 양쪽{" "}
          <strong>이관 매출(±)</strong>이 세무·대시보드에 반영됩니다.
        </p>
      </div>

      {message ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
          {message}
        </p>
      ) : null}

      <Card className="space-y-4 p-4">
        <h2 className="text-sm font-semibold">새 이관 요청</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>구분</Label>
            <Select
              value={kind}
              onChange={(e) =>
                setKind(e.target.value as InterTenantTransferKind)
              }
            >
              <option value="adoption">강아지·고양이 (미분양 재고)</option>
              <option value="surrender">파양</option>
            </Select>
          </div>
          <div>
            <Label>보내는 업체</Label>
            <Select
              value={fromTenantId}
              onChange={(e) => setFromTenantId(e.target.value)}
              disabled={!platformMode && Boolean(currentTenantId)}
            >
              <option value="">선택</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>받는 업체</Label>
            <Select
              value={toTenantId}
              onChange={(e) => setToTenantId(e.target.value)}
            >
              <option value="">선택</option>
              {tenants
                .filter((t) => t.id !== fromTenantId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </Select>
          </div>
          <div>
            <Label>이관 대상</Label>
            <Select
              value={sourceRecordId}
              onChange={(e) => {
                setSourceRecordId(e.target.value);
                const c = candidates.find((x) => x.id === e.target.value);
                if (c?.totalCost != null) {
                  setReceiverCostAmount(c.totalCost);
                }
              }}
            >
              <option value="">선택</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                  {c.totalCost != null
                    ? ` · 총원가 ${formatCurrency(c.totalCost)}`
                    : ""}
                </option>
              ))}
            </Select>
          </div>
          {kind === "adoption" ? (
            <>
              <div>
                <Label>받는 업체 새 관리번호</Label>
                <Input
                  value={receiverManagementNo}
                  onChange={(e) => setReceiverManagementNo(e.target.value)}
                  placeholder="받는 업체에서 부여할 번호"
                />
              </div>
              <div>
                <Label>받는 업체 입고금액(원가 기준)</Label>
                <Input
                  type="number"
                  value={receiverCostAmount}
                  onChange={(e) =>
                    setReceiverCostAmount(Number(e.target.value))
                  }
                />
                {selectedCandidate?.totalCost != null ? (
                  <p className="mt-1 text-xs text-slate-500">
                    이관 전 총원가 참고:{" "}
                    {formatCurrency(selectedCandidate.totalCost)}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}
          <div>
            <Label>보내는 업체 이관 매출 (±)</Label>
            <Input
              type="number"
              value={senderRevenue}
              onChange={(e) => setSenderRevenue(Number(e.target.value))}
            />
            <p className="mt-1 text-xs text-slate-500">
              손실·할인 시 마이너스 입력
            </p>
          </div>
          <div>
            <Label>받는 업체 이관 매출 (±)</Label>
            <Input
              type="number"
              value={receiverRevenue}
              onChange={(e) => setReceiverRevenue(Number(e.target.value))}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>메모</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {platformMode ? (
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={executeImmediately}
                  onChange={(e) => setExecuteImmediately(e.target.checked)}
                />
                INFOCS 직권 — 승인 없이 즉시 실행
              </label>
            </div>
          ) : null}
        </div>
        <Button
          type="button"
          disabled={
            saving ||
            !fromTenantId ||
            !toTenantId ||
            !sourceRecordId ||
            (kind === "adoption" && !receiverManagementNo.trim())
          }
          onClick={() => void submitRequest()}
        >
          {platformMode && executeImmediately ? "이관 실행" : "이관 요청"}
        </Button>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b px-4 py-3 text-sm font-semibold">이관 목록</div>
        <div className="overflow-x-auto">
          <table className="data-table min-w-full text-sm">
            <thead>
              <tr>
                <th>상태</th>
                <th>구분</th>
                <th>보내는 쪽</th>
                <th>받는 쪽</th>
                <th>보내는 매출</th>
                <th>받는 매출</th>
                <th>승인</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {transfers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-slate-500">
                    등록된 이관이 없습니다.
                  </td>
                </tr>
              ) : (
                transfers.map((t) => (
                  <tr key={t.id}>
                    <td>{STATUS_LABEL[t.status] ?? t.status}</td>
                    <td>{t.kind === "adoption" ? "재고" : "파양"}</td>
                    <td>{t.fromTenantName ?? t.fromTenantId}</td>
                    <td>{t.toTenantName ?? t.toTenantId}</td>
                    <td>{formatCurrency(t.senderRevenue)}</td>
                    <td>{formatCurrency(t.receiverRevenue)}</td>
                    <td className="text-xs">
                      보냄: {t.fromApprovedAt ? "✓" : "—"} / 받음:{" "}
                      {t.toApprovedAt ? "✓" : "—"}
                    </td>
                    <td className="whitespace-nowrap space-x-1">
                      {t.status === "awaiting_approvals" ||
                      t.status === "ready" ? (
                        <>
                          {!t.fromApprovedAt ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              type="button"
                              onClick={() =>
                                void approve(t, t.fromTenantId)
                              }
                            >
                              보내는 쪽 승인
                            </Button>
                          ) : null}
                          {!t.toApprovedAt ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              type="button"
                              onClick={() => void approve(t, t.toTenantId)}
                            >
                              받는 쪽 승인
                            </Button>
                          ) : null}
                          {t.status === "ready" ||
                          (t.fromApprovedAt && t.toApprovedAt) ? (
                            <Button
                              size="sm"
                              type="button"
                              onClick={() => void executeTransfer(t.id)}
                            >
                              실행
                            </Button>
                          ) : null}
                          <Button
                            size="sm"
                            variant="ghost"
                            type="button"
                            onClick={() => void rejectTransfer(t.id)}
                          >
                            거절
                          </Button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}