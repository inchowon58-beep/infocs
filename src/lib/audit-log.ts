import { newId } from "./store/storage";
import type {
  AppData,
  AuditChangeLine,
  AuditLogEntry,
  SessionUser,
  UserRole,
} from "./types";

export const MAX_AUDIT_LOG_ENTRIES = 20;

export type AppDataPayload = Omit<AppData, "auditLogs">;

export function appDataPayload(data: AppData): AppDataPayload {
  const { auditLogs: _a, ...rest } = data;
  return rest;
}

const COLLECTIONS: {
  key: keyof AppDataPayload;
  label: string;
  name: (item: Record<string, unknown>) => string;
}[] = [
  { key: "adoptions", label: "분양", name: (i) => String(i.managementNo ?? i.id) },
  { key: "hotels", label: "호텔", name: (i) => String(i.petName ?? i.id) },
  { key: "surrenders", label: "파양", name: (i) => String(i.petName ?? i.id) },
  { key: "expenses", label: "지출", name: (i) => String(i.description ?? i.id) },
  { key: "fixedExpenses", label: "고정비", name: (i) => String(i.description ?? i.id) },
  { key: "promotions", label: "프로모션", name: (i) => String(i.title ?? i.id) },
  {
    key: "liveBroadcastMonthlyBonuses",
    label: "라이브보너스",
    name: (i) => `${i.employeeUsername} ${i.year}-${i.month}`,
  },
  { key: "adjustments", label: "급여조정", name: (i) => String(i.note ?? i.id) },
  { key: "employees", label: "직원", name: (i) => String(i.name ?? i.username) },
  {
    key: "salesPhones",
    label: "영업번호",
    name: (i) => String(i.number ?? i.label ?? i.id),
  },
  {
    key: "phoneCallLogs",
    label: "전화량",
    name: (i) => `${i.date ?? ""} ${i.category ?? ""}`,
  },
];

const SETTINGS_LABELS: Record<string, string> = {
  vatRate: "부가세율",
  purchaseVatDeductible: "매입세액공제",
  corporateTaxRate: "법인세율",
  adoptionPetSaleVatExempt: "분양가면세",
  productSalesVatTaxable: "용품과세",
  safeMedicalVatTaxable: "안심메디컬과세",
  surrenderVatTaxable: "파양과세",
  hotelVatTaxable: "호텔과세",
};

function clonePayload(p: AppDataPayload): AppDataPayload {
  const clone = structuredClone(p);
  if (clone.contractVendor?.sealDataUrl) {
    clone.contractVendor = { ...clone.contractVendor, sealDataUrl: null };
  }
  if (Array.isArray(clone.contractDocuments)) {
    clone.contractDocuments = clone.contractDocuments.map((doc) => ({
      ...doc,
      signatureDataUrl: null,
    }));
  }
  return clone;
}

function maskField(key: string, value: unknown): string {
  if (key === "password") return "(비밀번호)";
  if (value === null || value === undefined) return "-";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function diffRecords(
  label: string,
  itemLabel: string,
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined,
  lines: AuditChangeLine[],
): void {
  const keys = new Set([
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}),
  ]);
  for (const k of keys) {
    if (k === "id") continue;
    const b = before?.[k];
    const a = after?.[k];
    if (JSON.stringify(b) === JSON.stringify(a)) continue;
    lines.push({
      field: `${label} · ${itemLabel} · ${k}`,
      before: maskField(k, b),
      after: maskField(k, a),
    });
  }
}

export function computeAuditDiff(
  before: AppDataPayload,
  after: AppDataPayload,
): { summary: string; changes: AuditChangeLine[] } {
  const changes: AuditChangeLine[] = [];
  const summaryParts: string[] = [];

  for (const { key, label, name } of COLLECTIONS) {
    const bArr =
      (before[key] as unknown as Record<string, unknown>[]) ?? [];
    const aArr =
      (after[key] as unknown as Record<string, unknown>[]) ?? [];
    const bMap = new Map(bArr.map((i) => [String(i.id), i]));
    const aMap = new Map(aArr.map((i) => [String(i.id), i]));

    let added = 0;
    let removed = 0;
    let updated = 0;

    for (const [id, item] of aMap) {
      if (!bMap.has(id)) {
        added += 1;
        changes.push({
          field: `${label} 추가`,
          before: "-",
          after: name(item),
        });
      }
    }
    for (const [id, item] of bMap) {
      if (!aMap.has(id)) {
        removed += 1;
        changes.push({
          field: `${label} 삭제`,
          before: name(item),
          after: "-",
        });
      }
    }
    for (const [id, aItem] of aMap) {
      const bItem = bMap.get(id);
      if (!bItem) continue;
      const lineStart = changes.length;
      diffRecords(label, name(aItem), bItem, aItem, changes);
      if (changes.length > lineStart) updated += 1;
    }

    if (added || removed || updated) {
      const bits = [];
      if (added) bits.push(`+${added}`);
      if (updated) bits.push(`수정${updated}`);
      if (removed) bits.push(`-${removed}`);
      summaryParts.push(`${label}(${bits.join(",")})`);
    }
  }

  const bSet = before.settings;
  const aSet = after.settings;
  if (JSON.stringify(bSet) !== JSON.stringify(aSet)) {
    summaryParts.push("설정");
    for (const k of Object.keys({ ...bSet, ...aSet })) {
      if (k === "incentivePolicy") {
        if (
          JSON.stringify(bSet.incentivePolicy) !==
          JSON.stringify(aSet.incentivePolicy)
        ) {
          changes.push({
            field: "인센티브 정책",
            before: JSON.stringify(bSet.incentivePolicy),
            after: JSON.stringify(aSet.incentivePolicy),
          });
        }
        continue;
      }
      const lk = SETTINGS_LABELS[k] ?? k;
      const b = (bSet as unknown as Record<string, unknown>)[k];
      const a = (aSet as unknown as Record<string, unknown>)[k];
      if (JSON.stringify(b) !== JSON.stringify(a)) {
        changes.push({
          field: `설정 · ${lk}`,
          before: maskField(k, b),
          after: maskField(k, a),
        });
      }
    }
  }

  const summary =
    summaryParts.length > 0
      ? summaryParts.join(", ")
      : changes.length > 0
        ? "데이터 변경"
        : "변경 없음";

  return { summary, changes };
}

function defaultActor(): SessionUser {
  return { username: "system", name: "시스템", role: "master" as UserRole };
}

export function createAuditEntry(
  before: AppDataPayload,
  after: AppDataPayload,
  actor: SessionUser | null,
  opts?: { action?: AuditLogEntry["action"]; masterNote?: string },
): AuditLogEntry | null {
  const { summary, changes } = computeAuditDiff(before, after);
  if (changes.length === 0 && opts?.action !== "restore") {
    return null;
  }
  const who = actor ?? defaultActor();
  return {
    id: newId(),
    createdAt: new Date().toISOString(),
    actorUsername: who.username,
    actorName: who.name,
    actorRole: who.role,
    action: opts?.action ?? "data_change",
    summary,
    changes,
    snapshotBefore: clonePayload(before),
    masterNote: opts?.masterNote ?? "",
  };
}

export function appendAuditOnCommit(
  prev: AppData,
  next: AppData,
  actor: SessionUser | null,
  opts?: { skipIfNoChanges?: boolean; action?: AuditLogEntry["action"]; masterNote?: string },
): AppData {
  const before = appDataPayload(prev);
  const after = appDataPayload(next);

  if (JSON.stringify(before) === JSON.stringify(after) && !opts?.action) {
    return { ...next, auditLogs: prev.auditLogs ?? [] };
  }

  const entry = createAuditEntry(before, after, actor, {
    action: opts?.action,
    masterNote: opts?.masterNote,
  });

  if (!entry && opts?.skipIfNoChanges !== false) {
    return { ...next, auditLogs: prev.auditLogs ?? [] };
  }

  const logs = [...(prev.auditLogs ?? [])];
  if (entry) logs.push(entry);

  return {
    ...next,
    auditLogs: logs.slice(-MAX_AUDIT_LOG_ENTRIES),
  };
}

export function restoreFromAuditEntry(
  current: AppData,
  entry: AuditLogEntry,
  actor: SessionUser | null,
): AppData {
  const restored: AppData = {
    ...clonePayload(entry.snapshotBefore),
    auditLogs: current.auditLogs ?? [],
  };
  return appendAuditOnCommit(current, restored, actor, {
    action: "restore",
    masterNote: `이력 복구 (${entry.id.slice(0, 8)}…)`,
  });
}

export function updateAuditLogNote(
  data: AppData,
  id: string,
  masterNote: string,
): AppData {
  return {
    ...data,
    auditLogs: (data.auditLogs ?? []).map((e) =>
      e.id === id ? { ...e, masterNote } : e,
    ),
  };
}

export function deleteAuditLogEntry(data: AppData, id: string): AppData {
  return {
    ...data,
    auditLogs: (data.auditLogs ?? []).filter((e) => e.id !== id),
  };
}