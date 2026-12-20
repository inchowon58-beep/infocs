import type { AppDataPayload } from "@/lib/audit-log";
import { getServerSeed } from "@/lib/store/storage";
import type { AppData } from "@/lib/types";

const COLLECTION_KEYS: (keyof AppDataPayload)[] = [
  "employees",
  "intakeSuppliers",
  "contractTemplates",
  "contractDocuments",
  "adoptions",
  "hotels",
  "surrenders",
  "expenses",
  "fixedExpenses",
  "promotions",
  "liveBroadcastMonthlyBonuses",
  "adjustments",
  "salesPhones",
  "phoneCallLogs",
];

/** 서버 동기화용 빈 스냅샷 (이력 메타만 유지, 복구 데이터는 브라우저 로컬에 보관) */
export function emptyAuditSnapshotPayload(): AppDataPayload {
  const seed = getServerSeed();
  return {
    employees: [],
    intakeSuppliers: [],
    contractVendor: {
      ...seed.contractVendor,
      sealDataUrl: null,
    },
    contractTemplates: [],
    contractDocuments: [],
    adoptions: [],
    hotels: [],
    surrenders: [],
    expenses: [],
    fixedExpenses: [],
    promotions: [],
    liveBroadcastMonthlyBonuses: [],
    adjustments: [],
    settings: seed.settings,
    salesPhones: [],
    phoneCallLogs: [],
    transferSettlements: [],
  };
}

/** 복구에 쓸 수 있는 스냅샷인지 (서버에 올릴 때는 false인 항목만 보냄) */
export function hasRestorableAuditSnapshot(s: AppDataPayload): boolean {
  for (const key of COLLECTION_KEYS) {
    const value = s[key];
    if (Array.isArray(value) && value.length > 0) return true;
  }
  if (s.contractVendor.sealDataUrl) return true;
  return false;
}

/** Vercel 요청 한도(약 4.5MB) 초과 방지 — 이력 스냅샷은 서버에 올리지 않음 */
export function appDataForRemoteSave(data: AppData): AppData {
  const strippedSnapshot = emptyAuditSnapshotPayload();
  return {
    ...data,
    auditLogs: (data.auditLogs ?? []).map((entry) => ({
      ...entry,
      snapshotBefore: strippedSnapshot,
    })),
  };
}

/** Supabase에서 받은 데이터 + 이 브라우저에만 남아 있는 이력 스냅샷 병합 */
export function mergeLocalAuditSnapshots(
  remote: AppData,
  local: AppData,
): AppData {
  const localById = new Map(
    (local.auditLogs ?? []).map((entry) => [entry.id, entry]),
  );
  return {
    ...remote,
    auditLogs: (remote.auditLogs ?? []).map((entry) => {
      const localEntry = localById.get(entry.id);
      if (
        localEntry &&
        hasRestorableAuditSnapshot(localEntry.snapshotBefore) &&
        !hasRestorableAuditSnapshot(entry.snapshotBefore)
      ) {
        return { ...entry, snapshotBefore: localEntry.snapshotBefore };
      }
      return entry;
    }),
  };
}

export function estimateJsonBytes(data: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(data)).length;
  } catch {
    return 0;
  }
}