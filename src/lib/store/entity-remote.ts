import { migrateContractImagesInAppData } from "@/lib/contract-assets";
import {
  deleteTransferSettlementsForTenant,
  loadTransferSettlementsForTenant,
} from "@/lib/inter-tenant-transfer/settlements";
import { createDemoAppData } from "@/lib/demo-app-data";
import {
  computeEntitySyncChanges,
  ENTITY_TABLE,
  type EntitySyncChange,
  hasEntityChanges,
  isRelationalEntitiesEnabled,
  pickSplitEntities,
  SPLIT_ENTITY_KEYS,
  type SplitEntityKey,
  stripSplitEntities,
} from "@/lib/store/entity-collections";
import {
  normalizeAdoption,
  normalizeContractDocument,
  normalizeExpense,
  normalizeHotel,
  normalizeSurrender,
} from "@/lib/store/normalize-records";
import { normalizeAppData } from "@/lib/store/storage";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  loadAppDataRemoteForTable,
  resolveDataTableForTenant,
  saveAppDataRemoteForTable,
  saveAppDataRemoteForTenant,
} from "@/lib/store/remote-app-data";
import type {
  AdoptionRecord,
  AppData,
  ContractDocument,
  ExpenseRecord,
  HotelRecord,
  SurrenderRecord,
} from "@/lib/types";

function normalizeEntityPayload(
  key: SplitEntityKey,
  raw: unknown,
): AdoptionRecord | HotelRecord | SurrenderRecord | ContractDocument | ExpenseRecord {
  const item = raw as { id: string };
  switch (key) {
    case "adoptions":
      return normalizeAdoption(item as AdoptionRecord);
    case "hotels":
      return normalizeHotel(item as HotelRecord);
    case "surrenders":
      return normalizeSurrender(item as SurrenderRecord);
    case "contractDocuments":
      return normalizeContractDocument(item as ContractDocument);
    case "expenses":
      return normalizeExpense(item as ExpenseRecord);
    default:
      return item as AdoptionRecord;
  }
}

export async function loadSplitEntitiesForTenant(
  tenantId: string,
): Promise<Pick<AppData, SplitEntityKey>> {
  const sb = getSupabaseAdmin();
  const empty = pickSplitEntities(normalizeAppData({}));
  if (!sb || !isRelationalEntitiesEnabled()) {
    return empty;
  }

  const result = { ...empty };

  for (const key of SPLIT_ENTITY_KEYS) {
    const table = ENTITY_TABLE[key];
    const { data: rows, error } = await sb
      .from(table)
      .select("id, payload")
      .eq("tenant_id", tenantId);

    if (error) {
      if (error.message.includes("does not exist")) {
        console.warn(`[entity-remote] table ${table} missing — run schema-entity-rows.sql`);
        continue;
      }
      console.error(`[entity-remote] load ${table}`, error.message);
      continue;
    }

    const list = (rows ?? []).map((row) =>
      normalizeEntityPayload(key, row.payload),
    );
    (result as Record<SplitEntityKey, unknown[]>)[key] = list;
  }

  return result;
}

async function countEntityRows(tenantId: string, table: string): Promise<number> {
  const sb = getSupabaseAdmin();
  if (!sb) return 0;
  const { count, error } = await sb
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  if (error) return 0;
  return count ?? 0;
}

/** 기존 app_data JSON 안의 대용량 배열 → row 테이블로 1회 이전 */
export async function migrateSplitEntitiesFromBlob(
  tenantId: string,
  blob: AppData,
): Promise<void> {
  if (!isRelationalEntitiesEnabled()) return;
  const sb = getSupabaseAdmin();
  if (!sb) return;

  const changes: EntitySyncChange[] = [];
  for (const key of SPLIT_ENTITY_KEYS) {
    const items = blob[key];
    if (!Array.isArray(items) || items.length === 0) continue;
    const table = ENTITY_TABLE[key];
    const existing = await countEntityRows(tenantId, table);
    if (existing > 0) continue;
    changes.push({
      entity: key,
      upserts: items,
      deletes: [],
    });
  }

  if (changes.length === 0) return;

  await applyEntitySyncChanges(tenantId, changes);

  const slim = stripSplitEntities(blob);
  const tableName = resolveDataTableForTenant(tenantId);
  await saveAppDataRemoteForTable(tableName, slim);
}

export async function applyEntitySyncChanges(
  tenantId: string,
  changes: EntitySyncChange[],
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error("Supabase not configured");

  for (const change of changes) {
    const table = ENTITY_TABLE[change.entity];
    const now = new Date().toISOString();

    if (change.deletes.length > 0) {
      const { error } = await sb
        .from(table)
        .delete()
        .eq("tenant_id", tenantId)
        .in("id", change.deletes);
      if (error) {
        throw new Error(`${table} delete: ${error.message}`);
      }
    }

    if (change.upserts.length > 0) {
      const rows = change.upserts.map((raw) => {
        const normalized = normalizeEntityPayload(change.entity, raw);
        return {
          tenant_id: tenantId,
          id: normalized.id,
          payload: normalized as unknown as Record<string, unknown>,
          updated_at: now,
        };
      });

      const chunkSize = 100;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const { error } = await sb.from(table).upsert(chunk, {
          onConflict: "tenant_id,id",
        });
        if (error) {
          throw new Error(`${table} upsert: ${error.message}`);
        }
      }
    }
  }
}

export async function deleteAllEntityRowsForTenant(
  tenantId: string,
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error("Supabase not configured");

  for (const key of SPLIT_ENTITY_KEYS) {
    const table = ENTITY_TABLE[key];
    const { error } = await sb.from(table).delete().eq("tenant_id", tenantId);
    if (error) {
      if (error.message.includes("does not exist")) continue;
      throw new Error(`${table} delete all: ${error.message}`);
    }
  }
}

async function deleteInterTenantTransfersForTenant(
  tenantId: string,
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const { error } = await sb
    .from("erp_inter_tenant_transfers")
    .delete()
    .or(`from_tenant_id.eq.${tenantId},to_tenant_id.eq.${tenantId}`);
  if (error) {
    if (error.message.includes("does not exist")) return;
    throw new Error(`inter-tenant transfers delete: ${error.message}`);
  }
}

export async function replaceAllEntitiesForTenant(
  tenantId: string,
  data: AppData,
): Promise<void> {
  await deleteAllEntityRowsForTenant(tenantId);

  const changes: EntitySyncChange[] = SPLIT_ENTITY_KEYS.map((key) => ({
    entity: key,
    upserts: [...(data[key] as unknown[])],
    deletes: [],
  }));

  await applyEntitySyncChanges(tenantId, changes);
}

/**
 * 업체 ERP를 샘플 1건 수준으로 완전 초기화 (row 테이블·이관·blob).
 */
export async function resetTenantToDemoData(
  tenantId: string,
): Promise<AppData> {
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error("Supabase not configured");

  await deleteAllEntityRowsForTenant(tenantId);
  await deleteTransferSettlementsForTenant(tenantId);
  await deleteInterTenantTransfersForTenant(tenantId);

  const demo = normalizeAppData(createDemoAppData());
  demo.transferSettlements = [];

  if (isRelationalEntitiesEnabled()) {
    await applyEntitySyncChanges(
      tenantId,
      SPLIT_ENTITY_KEYS.map((key) => ({
        entity: key,
        upserts: [...(demo[key] as unknown[])],
        deletes: [],
      })),
    );
    const savedBlob = await saveAppDataBlobForTenant(tenantId, demo);
    if (!savedBlob) throw new Error("설정 blob 저장 실패");
    return normalizeAppData({
      ...savedBlob,
      ...pickSplitEntities(demo),
      transferSettlements: [],
    });
  }

  const saved = await saveAppDataRemoteForTenant(tenantId, demo);
  if (!saved) throw new Error("데이터 저장 실패");
  return saved;
}

export async function loadFullAppDataForTenant(
  tenantId: string,
): Promise<AppData | null> {
  const tableName = resolveDataTableForTenant(tenantId);
  const blob = await loadAppDataRemoteForTable(tableName);
  if (!blob) return null;

  if (!isRelationalEntitiesEnabled()) {
    const settlements = await loadTransferSettlementsForTenant(tenantId);
    const normalized = normalizeAppData({
      ...blob,
      transferSettlements: settlements,
    });
    const { data: withAssets, migrated } = await migrateContractImagesInAppData(
      tenantId,
      normalized,
    );
    const withSettlements = {
      ...withAssets,
      transferSettlements: settlements,
    };
    if (migrated) {
      const tableName = resolveDataTableForTenant(tenantId);
      await saveAppDataRemoteForTable(tableName, withSettlements);
    }
    return withSettlements;
  }

  const entities = await loadSplitEntitiesForTenant(tenantId);
  const hasAnyRows = SPLIT_ENTITY_KEYS.some(
    (k) => (entities[k] as unknown[]).length > 0,
  );
  const hasBlobRows = SPLIT_ENTITY_KEYS.some(
    (k) => (blob[k] as unknown[]).length > 0,
  );

  if (!hasAnyRows && hasBlobRows) {
    await migrateSplitEntitiesFromBlob(tenantId, blob);
    const reloaded = await loadSplitEntitiesForTenant(tenantId);
    const settlements = await loadTransferSettlementsForTenant(tenantId);
    const merged = normalizeAppData({
      ...stripSplitEntities(blob),
      ...reloaded,
      transferSettlements: settlements,
    });
    const { data: withAssets, migrated } = await migrateContractImagesInAppData(
      tenantId,
      merged,
    );
    const withSettlements = {
      ...withAssets,
      transferSettlements: settlements,
    };
    if (migrated) {
      await persistAppDataForTenant(tenantId, withSettlements, merged);
    }
    return withSettlements;
  }

  const settlements = await loadTransferSettlementsForTenant(tenantId);
  const merged = normalizeAppData({
    ...stripSplitEntities(blob),
    ...entities,
    transferSettlements: settlements,
  });
  const { data: withAssets, migrated } = await migrateContractImagesInAppData(
    tenantId,
    merged,
  );
  const withSettlements = {
    ...withAssets,
    transferSettlements: settlements,
  };
  if (migrated) {
    await persistAppDataForTenant(tenantId, withSettlements, merged);
  }
  return withSettlements;
}

export async function saveAppDataBlobForTenant(
  tenantId: string,
  data: AppData,
): Promise<AppData | null> {
  const tableName = resolveDataTableForTenant(tenantId);
  const payload = isRelationalEntitiesEnabled()
    ? stripSplitEntities(normalizeAppData(data))
    : normalizeAppData(data);
  return saveAppDataRemoteForTable(tableName, payload);
}

/** 서버 라우트·계약 서명 등 — 변경분 또는 전체 반영 */
export async function persistAppDataForTenant(
  tenantId: string,
  next: AppData,
  prev: AppData | null,
): Promise<AppData | null> {
  const { data: assetSafe } = await migrateContractImagesInAppData(
    tenantId,
    normalizeAppData(next),
  );
  const normalized = assetSafe;

  if (!isRelationalEntitiesEnabled()) {
    const tableName = resolveDataTableForTenant(tenantId);
    return saveAppDataRemoteForTable(tableName, normalized);
  }

  if (prev) {
    const changes = computeEntitySyncChanges(prev, normalized);
    if (hasEntityChanges(changes)) {
      await applyEntitySyncChanges(tenantId, changes);
    }
  } else {
    await replaceAllEntitiesForTenant(tenantId, normalized);
  }

  const savedBlob = await saveAppDataBlobForTenant(tenantId, normalized);
  return savedBlob
    ? normalizeAppData({ ...savedBlob, ...pickSplitEntities(normalized) })
    : null;
}