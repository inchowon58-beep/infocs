import { NextResponse } from "next/server";
import {
  type EntitySyncChange,
  isRelationalEntitiesEnabled,
  SPLIT_ENTITY_KEYS,
} from "@/lib/store/entity-collections";
import { migrateContractDocumentSyncChanges } from "@/lib/contract-assets-sync";
import { applyEntitySyncChanges } from "@/lib/store/entity-remote";
import { getSession } from "@/lib/auth/session";
import { requireTenantId } from "@/lib/auth/tenant-guard";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";

function isEntitySyncChange(value: unknown): value is EntitySyncChange {
  if (!value || typeof value !== "object") return false;
  const o = value as EntitySyncChange;
  return (
    SPLIT_ENTITY_KEYS.includes(o.entity) &&
    Array.isArray(o.upserts) &&
    Array.isArray(o.deletes)
  );
}

/** 대용량 컬렉션만 변경분(upsert/delete) 동기화 */
export async function POST(request: Request) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantId = requireTenantId(user);
  if (!tenantId) {
    return NextResponse.json(
      { error: "업체를 먼저 선택해 주세요.", code: "TENANT_REQUIRED" },
      { status: 403 },
    );
  }

  if (!isSupabaseServerConfigured() || !isRelationalEntitiesEnabled()) {
    return NextResponse.json(
      { error: "Relational entity sync not enabled" },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawChanges = (body as { changes?: unknown }).changes;
  if (!Array.isArray(rawChanges)) {
    return NextResponse.json({ error: "changes array required" }, { status: 400 });
  }

  const changes = rawChanges.filter(isEntitySyncChange);
  if (changes.length === 0) {
    return NextResponse.json({ ok: true, applied: 0 });
  }

  try {
    const migratedChanges = await migrateContractDocumentSyncChanges(
      tenantId,
      changes,
    );
    await applyEntitySyncChanges(tenantId, migratedChanges);
    const applied = changes.reduce(
      (n, c) => n + c.upserts.length + c.deletes.length,
      0,
    );
    return NextResponse.json({
      ok: true,
      applied,
      syncedAt: new Date().toISOString(),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "sync failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}