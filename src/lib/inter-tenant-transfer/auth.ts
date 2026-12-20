import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { getTenantById } from "@/lib/tenant/registry";
import type { ErpTenant } from "@/lib/tenant/types";
import type { SessionUser } from "@/lib/types";

export async function isMasterOfTenant(
  user: SessionUser,
  tenantId: string,
): Promise<boolean> {
  if (canAccessPlatformAdmin(user)) return true;
  if (user.role !== "master" || user.tenantId !== tenantId) return false;
  const tenant = await getTenantById(tenantId);
  if (!tenant) return false;
  return user.username === tenant.masterUsername;
}

export function canViewTransfer(
  user: SessionUser,
  fromTenantId: string,
  toTenantId: string,
): boolean {
  if (canAccessPlatformAdmin(user)) return true;
  return (
    user.tenantId === fromTenantId || user.tenantId === toTenantId
  );
}

export async function canApproveTransferSide(
  user: SessionUser,
  tenantId: string,
): Promise<boolean> {
  return isMasterOfTenant(user, tenantId);
}