import { createSeedData } from "@/lib/seed";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { LEGACY_TENANT } from "@/lib/tenant/registry";
import { tenantDataTableForId } from "@/lib/tenant/table-name";
import type { AppData } from "@/lib/types";
import { DATA_VERSION, normalizeAppData } from "@/lib/store/storage";

const ROW_ID = "default";

export function resolveDataTableForTenant(tenantId: string | undefined): string {
  if (!tenantId || tenantId === LEGACY_TENANT.id) {
    return LEGACY_TENANT.dataTable;
  }
  if (tenantId.startsWith("tm_") && tenantId.endsWith("_app_data")) {
    return tenantId;
  }
  return tenantDataTableForId(tenantId);
}

/** @deprecated tenant 컨텍스트 없이 호출 — default(app_data) 만 사용 */
export async function loadAppDataRemote(): Promise<AppData | null> {
  return loadAppDataRemoteForTable(LEGACY_TENANT.dataTable);
}

/** @deprecated */
export async function saveAppDataRemote(data: AppData): Promise<AppData | null> {
  return saveAppDataRemoteForTable(LEGACY_TENANT.dataTable, data);
}

export async function loadAppDataRemoteForTenant(
  tenantId: string,
): Promise<AppData | null> {
  const table = resolveDataTableForTenant(tenantId);
  return loadAppDataRemoteForTable(table);
}

export async function saveAppDataRemoteForTenant(
  tenantId: string,
  data: AppData,
): Promise<AppData | null> {
  const table = resolveDataTableForTenant(tenantId);
  return saveAppDataRemoteForTable(table, data);
}

export async function loadAppDataRemoteForTable(
  tableName: string,
): Promise<AppData | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;

  const { data: row, error } = await sb
    .from(tableName)
    .select("payload, data_version")
    .eq("id", ROW_ID)
    .maybeSingle();

  if (error) {
    console.error(`[${tableName}] load failed`, error.message);
    return null;
  }

  if (!row?.payload) {
    const seed = createSeedData();
    const saved = await saveAppDataRemoteForTable(tableName, seed);
    return saved ?? seed;
  }

  return normalizeAppData(row.payload);
}

export async function saveAppDataRemoteForTable(
  tableName: string,
  data: AppData,
): Promise<AppData | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;

  const payload = normalizeAppData(data);
  const { error } = await sb.from(tableName).upsert(
    {
      id: ROW_ID,
      data_version: DATA_VERSION,
      payload: payload as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) {
    console.error(`[${tableName}] save failed`, error.message, error.details);
    if (error.message.includes("Invalid path")) {
      throw new Error(
        "Supabase Project URL 이 잘못되었습니다. Vercel의 NEXT_PUBLIC_SUPABASE_URL 을 " +
          "https://프로젝트ID.supabase.co 만 넣고 Redeploy 하세요. (/rest/v1·대시보드 URL 금지)",
      );
    }
    if (error.message.toLowerCase().includes("permission denied")) {
      throw new Error(
        "DB 권한 오류: (1) Vercel SUPABASE_SERVICE_ROLE_KEY 에 Secret(sb_secret_) 또는 service_role 키인지 확인 " +
          "(Publishable/anon 금지). (2) Supabase SQL Editor에서 supabase/fix-app-data-grants.sql 및 schema-tenants.sql 실행.",
      );
    }
    throw new Error(error.message);
  }

  return payload;
}