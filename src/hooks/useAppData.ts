"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { appendAuditOnCommit } from "@/lib/audit-log";
import { getAuditActor } from "@/lib/audit-actor";
import { enforceCommitPermissions } from "@/lib/commit-permissions";
import { isRemoteAppDataEnabled } from "@/lib/store/data-source";
import {
  computeEntitySyncChanges,
  hasEntityChanges,
  isRelationalEntitiesEnabled,
  stripSplitEntities,
} from "@/lib/store/entity-collections";
import {
  appDataForRemoteSave,
  estimateJsonBytes,
  mergeLocalAuditSnapshots,
} from "@/lib/store/remote-payload";

export { isRemoteAppDataEnabled };
import {
  getServerSeed,
  invalidateAppDataCache,
  loadAppData,
  normalizeAppData,
  saveAppData,
  STORAGE_KEY,
} from "@/lib/store/storage";
import type { AppData, AuditAction } from "@/lib/types";

export interface CommitOptions {
  skipAudit?: boolean;
  auditAction?: AuditAction;
  auditNote?: string;
}

let memoryData: AppData | null = null;
let remoteLoadStarted = false;
let remoteReady = !isRemoteAppDataEnabled();
let saveQueue: Promise<void> = Promise.resolve();
let lastSyncError: string | null = null;
let lastSyncedAt: string | null = null;
/** 서버와 동기화된 스냅샷 — row 단위 변경분 계산용 */
let lastRemoteSyncSnapshot: AppData | null = null;

export const APP_DATA_SYNC_EVENT = "genipet-app-data-sync";

const listeners: Array<() => void> = [];

function emitSyncMeta() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(APP_DATA_SYNC_EVENT, {
        detail: { error: lastSyncError, syncedAt: lastSyncedAt },
      }),
    );
  }
}

function emit() {
  for (const l of listeners) l();
  emitSyncMeta();
}

export function getAppDataSyncMeta() {
  return { error: lastSyncError, syncedAt: lastSyncedAt };
}

function subscribe(listener: () => void) {
  listeners.push(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && !isRemoteAppDataEnabled()) {
      invalidateAppDataCache();
      memoryData = null;
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    const i = listeners.indexOf(listener);
    if (i >= 0) listeners.splice(i, 1);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getSnapshot(): AppData {
  if (memoryData) return memoryData;
  return loadAppData();
}

function getServerSnapshot(): AppData {
  return getServerSeed();
}

function getRemoteReady(): boolean {
  return remoteReady;
}

async function fetchRemoteAppData(): Promise<void> {
  const res = await fetch("/api/app-data", { credentials: "include" });
  if (!res.ok) {
    console.warn(
      "[useAppData] remote load failed, using local cache",
      res.status,
    );
    memoryData = loadAppData();
    return;
  }
  const json = (await res.json()) as { data: AppData };
  const localBeforeMerge = loadAppData();
  const merged = mergeLocalAuditSnapshots(
    normalizeAppData(json.data),
    localBeforeMerge,
  );
  memoryData = merged;
  lastRemoteSyncSnapshot = structuredClone(merged);
  saveAppData(memoryData);
  invalidateAppDataCache();
}

function startRemoteLoad() {
  if (remoteLoadStarted || !isRemoteAppDataEnabled()) return;
  remoteLoadStarted = true;
  void fetchRemoteAppData()
    .catch(() => {
      memoryData = loadAppData();
    })
    .finally(() => {
      remoteReady = true;
      emit();
    });
}

export function useAppData() {
  const data = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(subscribe, getRemoteReady, () => true);

  useEffect(() => {
    startRemoteLoad();
  }, []);

  const persist = useCallback((next: AppData) => {
    const normalized = normalizeAppData(next);
    saveAppData(normalized);
    memoryData = normalized;
    emit();

    if (!isRemoteAppDataEnabled()) return;

    saveQueue = saveQueue.then(async () => {
      try {
        const relational = isRelationalEntitiesEnabled();
        const diffBase = lastRemoteSyncSnapshot ?? normalized;

        if (relational && hasEntityChanges(computeEntitySyncChanges(diffBase, normalized))) {
          const entityRes = await fetch("/api/records/sync", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              changes: computeEntitySyncChanges(diffBase, normalized),
            }),
          });
          const entityJson = (await entityRes.json().catch(() => ({}))) as {
            error?: string;
          };
          if (!entityRes.ok) {
            lastSyncError =
              entityJson.error ?? `업무 데이터 동기화 실패 (${entityRes.status})`;
            lastSyncedAt = null;
            emitSyncMeta();
            return;
          }
        }

        const blobSource = relational
          ? stripSplitEntities(normalized)
          : normalized;
        const remoteBody = appDataForRemoteSave(blobSource);
        const payload = { data: remoteBody };
        const res = await fetch("/api/app-data", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
          syncedAt?: string;
        };
        if (!res.ok) {
          const approxMb = (
            estimateJsonBytes(payload) /
            (1024 * 1024)
          ).toFixed(1);
          lastSyncError =
            res.status === 413
              ? `설정·이력 저장 용량 초과 (약 ${approxMb}MB). 이력 관리에서 오래된 항목을 삭제해 주세요.`
              : (json.error ?? `서버 저장 실패 (${res.status})`);
          lastSyncedAt = null;
          console.error("[useAppData] remote save failed", res.status, json);
          emitSyncMeta();
          return;
        }
        lastSyncError = null;
        lastSyncedAt = json.syncedAt ?? new Date().toISOString();
        lastRemoteSyncSnapshot = structuredClone(normalized);
        emitSyncMeta();
      } catch (e) {
        lastSyncError = "네트워크 오류로 서버에 저장하지 못했습니다.";
        lastSyncedAt = null;
        console.error("[useAppData] remote save error", e);
        emitSyncMeta();
      }
    });
  }, []);

  const update = useCallback(
    (recipe: (prev: AppData) => AppData) => {
      persist(recipe(getSnapshot()));
    },
    [persist],
  );

  const commit = useCallback(
    (next: AppData, opts?: CommitOptions) => {
      const prev = getSnapshot();
      const actor = getAuditActor();
      const guarded = enforceCommitPermissions(prev, next, actor);
      const final = opts?.skipAudit
        ? guarded
        : appendAuditOnCommit(prev, guarded, actor, {
            action: opts?.auditAction,
            masterNote: opts?.auditNote,
          });
      persist(final);
    },
    [persist],
  );

  return { data, ready, update, commit, setData: persist };
}