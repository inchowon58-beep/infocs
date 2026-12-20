import { normalizeTenantDisplayName } from "@/lib/tenant/display-name";
import { modulesForSession } from "@/lib/tenant/modules";
import {
  getPlatformSettings,
  getTenantById,
  listActiveTenants,
} from "@/lib/tenant/registry";
import type { SessionUser } from "@/lib/types";

/** 멀티업체 도입 전 JWT( tenantId·isPlatformMaster 없음 ) 보정 */
export async function enrichSession(user: SessionUser): Promise<SessionUser> {
  try {
    return await enrichSessionInner(user);
  } catch (e) {
    console.error("[enrichSession] failed", e);
    return user;
  }
}

async function enrichSessionInner(user: SessionUser): Promise<SessionUser> {
  if (user.tenantId && user.isPlatformMaster) {
    return user;
  }

  const platform = await getPlatformSettings();
  const isPlatformAccount =
    user.isPlatformMaster === true ||
    (user.role === "master" && user.username === platform.masterUsername);

  if (isPlatformAccount) {
    const tenant = user.tenantId
      ? await getTenantById(user.tenantId)
      : null;
    return {
      ...user,
      isPlatformMaster: true,
      name: user.name.includes("플랫폼") ? user.name : "INFOCS 플랫폼 관리자",
      tenantId: user.tenantId,
      tenantName: user.tenantId
        ? normalizeTenantDisplayName(user.tenantId, user.tenantName ?? "")
        : user.tenantName,
      tenantModules: tenant
        ? modulesForSession(tenant.enabledModules)
        : user.tenantModules,
    };
  }

  if (user.tenantId) {
    const tenant = await getTenantById(user.tenantId);
    return {
      ...user,
      isPlatformMaster: false,
      tenantName: normalizeTenantDisplayName(
        user.tenantId,
        user.tenantName ?? tenant?.name ?? "",
      ),
      tenantModules: modulesForSession(tenant?.enabledModules),
    };
  }

  const tenants = await listActiveTenants();
  const fallback = tenants.find((t) => t.id === "default") ?? tenants[0];
  if (!fallback) {
    return user;
  }

  return {
    ...user,
    tenantId: fallback.id,
    tenantName: fallback.name,
    isPlatformMaster: false,
    tenantModules: modulesForSession(fallback.enabledModules),
  };
}

export function sessionNeedsCookieRefresh(
  raw: SessionUser,
  enriched: SessionUser,
): boolean {
  return (
    raw.tenantId !== enriched.tenantId ||
    raw.tenantName !== enriched.tenantName ||
    raw.isPlatformMaster !== enriched.isPlatformMaster ||
    raw.name !== enriched.name
  );
}