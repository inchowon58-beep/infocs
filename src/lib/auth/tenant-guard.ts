import type { SessionUser } from "@/lib/types";

export function requireTenantId(user: SessionUser | null): string | null {
  if (!user?.tenantId) return null;
  return user.tenantId;
}

export function canAccessPlatformAdmin(user: SessionUser | null): boolean {
  return user?.isPlatformMaster === true;
}

export function needsTenantSelection(user: SessionUser | null): boolean {
  if (!user) return false;
  if (user.tenantId) return false;
  return user.isPlatformMaster === true;
}