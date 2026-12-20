import { MASTER_PASSWORD, MASTER_USERNAME } from "@/lib/seed";
import { getSupabaseAdmin, isSupabaseServerConfigured } from "@/lib/supabase/admin";
import { createSeedData } from "@/lib/seed";
import type { ErpPlatformSettings, ErpTenant } from "@/lib/tenant/types";
import {
  DEFAULT_TENANT_DISPLAY_NAME,
  normalizeTenantDisplayName,
} from "@/lib/tenant/display-name";
import { tenantDataTableForId } from "@/lib/tenant/table-name";
import {
  DEFAULT_TENANT_MODULES,
  normalizeTenantModules,
  type TenantModules,
} from "@/lib/tenant/modules";
import {
  loadAppDataRemoteForTable,
  saveAppDataRemoteForTable,
} from "@/lib/store/remote-app-data";

export const LEGACY_TENANT: ErpTenant = {
  id: "default",
  name: DEFAULT_TENANT_DISPLAY_NAME,
  dataTable: "app_data",
  masterUsername: MASTER_USERNAME,
  masterPassword: MASTER_PASSWORD,
  active: true,
  enabledModules: { ...DEFAULT_TENANT_MODULES },
  createdAt: new Date(0).toISOString(),
};

type TenantRow = {
  id: string;
  name: string;
  data_table: string;
  master_username: string;
  master_password: string;
  active: boolean;
  enabled_modules?: unknown;
  created_at: string;
};

function mapTenant(row: TenantRow): ErpTenant {
  return {
    id: row.id,
    name: normalizeTenantDisplayName(row.id, row.name),
    dataTable: row.data_table,
    masterUsername: row.master_username,
    masterPassword: row.master_password,
    active: row.active,
    enabledModules: normalizeTenantModules(row.enabled_modules),
    createdAt: row.created_at,
  };
}

export async function getPlatformSettings(): Promise<ErpPlatformSettings> {
  const envUser = process.env.PLATFORM_MASTER_USERNAME?.trim();
  const envPass = process.env.PLATFORM_MASTER_PASSWORD ?? "";

  const sb = getSupabaseAdmin();
  if (!sb) {
    return {
      masterUsername: envUser || MASTER_USERNAME,
      masterPassword: envPass || MASTER_PASSWORD,
    };
  }

  const { data, error } = await sb
    .from("erp_platform_settings")
    .select("master_username, master_password")
    .eq("id", "default")
    .maybeSingle();

  if (error || !data) {
    return {
      masterUsername: envUser || MASTER_USERNAME,
      masterPassword: envPass || MASTER_PASSWORD,
    };
  }

  return {
    masterUsername: data.master_username,
    masterPassword: data.master_password,
  };
}

export async function listActiveTenants(): Promise<ErpTenant[]> {
  const sb = getSupabaseAdmin();
  if (!sb || !isSupabaseServerConfigured()) {
    return [LEGACY_TENANT];
  }

  const { data, error } = await sb
    .from("erp_tenants")
    .select("*")
    .eq("active", true)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[erp_tenants] list failed", error.message);
    return [LEGACY_TENANT];
  }

  if (!data?.length) return [LEGACY_TENANT];
  return data.map((row) => mapTenant(row as TenantRow));
}

export async function getTenantById(id: string): Promise<ErpTenant | null> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return id === LEGACY_TENANT.id ? LEGACY_TENANT : null;
  }

  const { data, error } = await sb
    .from("erp_tenants")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return mapTenant(data as TenantRow);
}

export async function updateTenantModules(
  id: string,
  enabledModules: TenantModules,
): Promise<{ tenant: ErpTenant } | { error: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) return { error: "Supabase가 설정되지 않았습니다." };

  const normalized = normalizeTenantModules(enabledModules);
  const { data, error } = await sb
    .from("erp_tenants")
    .update({ enabled_modules: normalized })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    if (error.message.includes("enabled_modules")) {
      return {
        error:
          "enabled_modules 컬럼이 없습니다. supabase/schema-tenant-modules.sql 을 실행해 주세요.",
      };
    }
    return { error: error.message };
  }
  if (!data) return { error: "업체를 찾을 수 없습니다." };
  return { tenant: mapTenant(data as TenantRow) };
}

export async function createTenant(input: {
  id: string;
  name: string;
  masterUsername: string;
  masterPassword: string;
  enabledModules?: TenantModules;
}): Promise<{ tenant: ErpTenant } | { error: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return { error: "Supabase가 설정되지 않았습니다." };
  }

  const dataTable = tenantDataTableForId(input.id);

  const { error: rpcError } = await sb.rpc("erp_create_tenant_data_table", {
    p_table_name: dataTable,
  });

  if (rpcError) {
    return {
      error:
        rpcError.message.includes("function")
          ? "supabase/schema-tenants.sql 을 SQL Editor에서 실행해 주세요."
          : rpcError.message,
    };
  }

  const seed = createSeedData();
  const saved = await saveAppDataRemoteForTable(dataTable, seed);
  if (!saved) {
    return { error: "업체 초기 데이터 저장에 실패했습니다." };
  }

  const enabledModules = normalizeTenantModules(
    input.enabledModules ?? DEFAULT_TENANT_MODULES,
  );

  const row = {
    id: input.id,
    name: input.name.trim(),
    data_table: dataTable,
    master_username: input.masterUsername.trim(),
    master_password: input.masterPassword,
    active: true,
    enabled_modules: enabledModules,
  };

  const { error: insertError } = await sb.from("erp_tenants").insert(row);
  if (insertError) {
    return { error: insertError.message };
  }

  return {
    tenant: {
      id: row.id,
      name: row.name,
      dataTable: row.data_table,
      masterUsername: row.master_username,
      masterPassword: row.master_password,
      active: true,
      enabledModules,
      createdAt: new Date().toISOString(),
    },
  };
}

/** 고객 서명 토큰으로 어느 업체 DB인지 찾기 (구 링크 /sign/[token] 호환) */
export async function findTenantIdBySignToken(
  token: string,
): Promise<{ tenantId: string; dataTable: string } | null> {
  const tenants = await listActiveTenants();
  for (const t of tenants) {
    const data = await loadAppDataRemoteForTable(t.dataTable);
    if (!data) continue;
    const hit = data.contractDocuments.some((d) => d.signToken === token);
    if (hit) return { tenantId: t.id, dataTable: t.dataTable };
  }
  return null;
}