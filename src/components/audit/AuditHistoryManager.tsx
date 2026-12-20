"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAppData } from "@/hooks/useAppData";
import { useListPagination } from "@/hooks/useListPagination";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import {
  deleteAuditLogEntry,
  restoreFromAuditEntry,
  updateAuditLogNote,
} from "@/lib/audit-log";
import { hasRestorableAuditSnapshot } from "@/lib/store/remote-payload";
import { getAuditActor } from "@/lib/audit-actor";
import { formatDate } from "@/lib/format";
import type { AuditLogEntry } from "@/lib/types";

export function AuditHistoryManager() {
  const { data, commit } = useAppData();
  const [detail, setDetail] = useState<AuditLogEntry | null>(null);
  const [editNote, setEditNote] = useState<AuditLogEntry | null>(null);
  const [noteText, setNoteText] = useState("");

  const logs = useMemo(() => {
    return [...(data?.auditLogs ?? [])].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [data?.auditLogs]);

  const logPagination = useListPagination(logs);

  if (!data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  function restore(entry: AuditLogEntry) {
    if (!hasRestorableAuditSnapshot(entry.snapshotBefore)) {
      alert(
        "이 이력에는 복구용 스냅샷이 없습니다. 같은 PC에서 최근에 기록된 이력만 복구할 수 있습니다.",
      );
      return;
    }
    if (
      !confirm(
        `이 시점(${formatDate(entry.createdAt)}) 직전 데이터로 복구합니다. 현재 데이터는 덮어씌워집니다. 계속할까요?`,
      )
    ) {
      return;
    }
    const next = restoreFromAuditEntry(data, entry, getAuditActor());
    commit(next);
  }

  function saveNote() {
    if (!editNote) return;
    commit(updateAuditLogNote(data, editNote.id, noteText), { skipAudit: true });
    setEditNote(null);
  }

  function removeLog(entry: AuditLogEntry) {
    if (!confirm("이 변경 이력만 삭제합니다. 실제 업무 데이터는 바뀌지 않습니다.")) {
      return;
    }
    commit(deleteAuditLogEntry(data, entry.id), { skipAudit: true });
    if (detail?.id === entry.id) setDetail(null);
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-heading">데이터 변경 이력</h1>
        <p className="mt-1 text-sm text-slate-500">
          마스터 전용 · 최근 {logs.length}건 저장 (복구 시 해당 시점 직전 스냅샷
          으로 되돌림)
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table min-w-full text-sm">
            <thead>
              <tr>
                <th>일시</th>
                <th>작업자</th>
                <th>구분</th>
                <th>요약</th>
                <th>변경</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-slate-500">
                    아직 저장된 변경 이력이 없습니다. 데이터를 수정하면 자동
                    기록됩니다.
                  </td>
                </tr>
              ) : (
                logPagination.pagedItems.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap text-xs">
                      {new Date(e.createdAt).toLocaleString("ko-KR")}
                    </td>
                    <td>
                      <span className="font-medium">{e.actorName}</span>
                      <span className="block text-xs text-slate-500">
                        {e.actorUsername}
                      </span>
                    </td>
                    <td>
                      {e.action === "restore" ? (
                        <span className="text-emerald-700">복구</span>
                      ) : (
                        "수정"
                      )}
                    </td>
                    <td className="max-w-xs">
                      <span className="line-clamp-2">{e.summary}</span>
                      {e.masterNote ? (
                        <span className="mt-0.5 block text-xs text-slate-500">
                          메모: {e.masterNote}
                        </span>
                      ) : null}
                    </td>
                    <td>{e.changes.length}항목</td>
                    <td className="space-x-1 whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        onClick={() => setDetail(e)}
                      >
                        상세
                      </Button>
                      <Button
                        size="sm"
                        type="button"
                        onClick={() => restore(e)}
                      >
                        복구
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        type="button"
                        onClick={() => {
                          setEditNote(e);
                          setNoteText(e.masterNote);
                        }}
                      >
                        메모
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600"
                        type="button"
                        onClick={() => removeLog(e)}
                      >
                        삭제
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <ListPaginationBar pagination={logPagination} />
      </Card>

      <Modal
        open={detail !== null}
        title="변경 상세"
        onClose={() => setDetail(null)}
        wide
      >
        {detail ? (
          <div className="space-y-3 text-sm">
            <p>
              <span className="text-slate-500">작업자</span>{" "}
              {detail.actorName} ({detail.actorUsername})
            </p>
            <p>
              <span className="text-slate-500">일시</span>{" "}
              {new Date(detail.createdAt).toLocaleString("ko-KR")}
            </p>
            <p>
              <span className="text-slate-500">요약</span> {detail.summary}
            </p>
            <div className="max-h-96 overflow-auto rounded border border-slate-200">
              <table className="data-table min-w-full text-xs">
                <thead>
                  <tr>
                    <th>항목</th>
                    <th>이전</th>
                    <th>이후</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.changes.map((c, i) => (
                    <tr key={i}>
                      <td className="font-medium">{c.field}</td>
                      <td className="max-w-[12rem] break-all text-slate-600">
                        {c.before}
                      </td>
                      <td className="max-w-[12rem] break-all text-slate-900">
                        {c.after}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button type="button" onClick={() => restore(detail)}>
              이 시점 직전으로 복구
            </Button>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={editNote !== null}
        title="이력 메모 수정"
        onClose={() => setEditNote(null)}
      >
        <div>
          <Label>마스터 메모</Label>
          <Textarea
            value={noteText}
            onChange={(ev) => setNoteText(ev.target.value)}
            rows={4}
          />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            type="button"
            onClick={() => setEditNote(null)}
          >
            취소
          </Button>
          <Button type="button" onClick={saveNote}>
            저장
          </Button>
        </div>
      </Modal>
    </div>
  );
}