"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { appendAuditOnCommit } from "@/lib/audit-log";
import { getAuditActor } from "@/lib/audit-actor";
import { enforceCommitPermissions } from "@/lib/commit-permissions";
import { isRemoteAppDataEnabled } from "@/lib/store/data-source";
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

const listeners: Array<() => void> = [];

function emit() {
  for (const l of listeners) l();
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
  memoryData = normalizeAppData(json.data);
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
        const res = await fetch("/api/app-data", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: normalized }),
        });
        if (!res.ok) {
          console.error("[useAppData] remote save failed", res.status);
        }
      } catch (e) {
        console.error("[useAppData] remote save error", e);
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