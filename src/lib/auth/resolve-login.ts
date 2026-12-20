import { validateCredentials } from "@/lib/auth/credentials";
import {
  getPlatformSettings,
  LEGACY_TENANT,
  listActiveTenants,
} from "@/lib/tenant/registry";
import { DEFAULT_TENANT_DISPLAY_NAME } from "@/lib/tenant/display-name";
import { modulesForSession } from "@/lib/tenant/modules";
import type { ErpTenant } from "@/lib/tenant/types";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";
import {
  loadAppDataRemoteForTable,
} from "@/lib/store/remote-app-data";
import { createSeedData } from "@/lib/seed";
import type { AppData, SessionUser } from "@/lib/types";
import type { LoginOutcome } from "@/lib/tenant/types";

function tenantMasterUser(tenant: ErpTenant): SessionUser {
  return {
    username: tenant.masterUsername,
    role: "master",
    name: `${tenant.name} 마스터`,
    tenantId: tenant.id,
    tenantName: tenant.name,
    isPlatformMaster: false,
    tenantModules: modulesForSession(tenant.enabledModules),
  };
}

function platformMasterUser(settings: { masterUsername: string }): SessionUser {
  return {
    username: settings.masterUsername,
    role: "master",
    name: "INFOCS 플랫폼 관리자",
    isPlatformMaster: true,
  };
}

async function employeeInTenant(
  tenant: ErpTenant,
  username: string,
  password: string,
): Promise<SessionUser | null> {
  let data: AppData | null = null;
  if (isSupabaseServerConfigured()) {
    data = await loadAppDataRemoteForTable(tenant.dataTable);
  }
  if (!data) {
    data = createSeedData();
  }
  const user = validateCredentials(username, password, data);
  if (!user || user.role === "master") return null;
  return {
    ...user,
    tenantId: tenant.id,
    tenantName: tenant.name,
    isPlatformMaster: false,
    tenantModules: modulesForSession(tenant.enabledModules),
  };
}

export async function resolveLogin(
  username: string,
  password: string,
  localEmployees?: AppData["employees"],
): Promise<LoginOutcome | null> {
  const trimmed = username.trim();

  if (!isSupabaseServerConfigured()) {
    const data = localEmployees
      ? { ...createSeedData(), employees: localEmployees }
      : createSeedData();
    const user = validateCredentials(trimmed, password, data);
    if (!user) return null;
    if (user.role === "master" && trimmed === user.username) {
      return {
        kind: "platform_master",
        user: {
          ...user,
          name: "INFOCS 플랫폼 관리자",
          isPlatformMaster: true,
        },
      };
    }
    return {
      kind: "tenant_user",
      user: {
        ...user,
        tenantId: "default",
        tenantName: DEFAULT_TENANT_DISPLAY_NAME,
        isPlatformMaster: false,
      },
      tenant: {
        ...LEGACY_TENANT,
        masterUsername: trimmed,
        masterPassword: password,
      },
    };
  }

  const platform = await getPlatformSettings();
  if (
    trimmed === platform.masterUsername &&
    password === platform.masterPassword
  ) {
    return {
      kind: "platform_master",
      user: platformMasterUser(platform),
    };
  }

  const tenants = await listActiveTenants();

  for (const tenant of tenants) {
    if (
      trimmed === tenant.masterUsername &&
      password === tenant.masterPassword
    ) {
      return {
        kind: "tenant_user",
        user: tenantMasterUser(tenant),
        tenant,
      };
    }
  }

  for (const tenant of tenants) {
    const empUser = await employeeInTenant(tenant, trimmed, password);
    if (empUser) {
      return { kind: "tenant_user", user: empUser, tenant };
    }
  }

  return null;
}

export function sessionWithTenant(
  base: SessionUser,
  tenant: ErpTenant,
): SessionUser {
  return {
    ...base,
    tenantId: tenant.id,
    tenantName: tenant.name,
    tenantModules: modulesForSession(tenant.enabledModules),
    role: base.isPlatformMaster ? "master" : base.role,
    name: base.isPlatformMaster
      ? `INFOCS · ${tenant.name}`
      : base.name,
  };
}