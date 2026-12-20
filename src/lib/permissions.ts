import type { AppData, Employee, SessionUser, StaffRole, UserRole } from "./types";

export function resolveSessionUser(
  session: SessionUser | null,
  data: AppData | null,
): SessionUser | null {
  if (!session) return null;
  if (session.role === "master") return session;
  if (!data) return session;
  const emp = data.employees.find(
    (e) => e.username === session.username && e.isActive,
  );
  if (!emp) return session;
  const role: UserRole = emp.role === "manager" ? "manager" : "employee";
  return {
    username: session.username,
    name: emp.name,
    role,
    tenantId: session.tenantId,
    tenantName: session.tenantName,
    isPlatformMaster: session.isPlatformMaster,
    tenantModules: session.tenantModules,
  };
}

export function findStaff(
  data: AppData | null | undefined,
  username: string | undefined,
): Employee | undefined {
  if (!data || !username) return undefined;
  return data.employees.find((e) => e.username === username && e.isActive);
}

export function canWriteOperational(
  user: SessionUser | null,
  staff: Employee | undefined,
): boolean {
  if (!user) return false;
  if (user.role === "master" || user.role === "manager") return true;
  return staff?.canWrite ?? true;
}

/** 분양·호텔 등 타인 건 삭제·담당 변경 */
export function canManageAllRecords(user: SessionUser | null): boolean {
  return user?.role === "master" || user?.role === "manager";
}

export function canEditVariableExpenses(user: SessionUser | null): boolean {
  return user?.role === "master" || user?.role === "manager";
}

export function canEditFixedExpenses(user: SessionUser | null): boolean {
  return user?.role === "master";
}

export function isMasterFinance(user: SessionUser | null): boolean {
  return user?.role === "master";
}

export function roleBadge(
  user: SessionUser | null,
  staff: Employee | undefined,
): string {
  if (!user) return "";
  if (user.isPlatformMaster) return "플랫폼";
  if (user.role === "master") return "마스터";
  if (user.role === "manager") return "매니저";
  if (staff?.canWrite === false) return "직원 (조회)";
  return "직원 (편집)";
}

export function normalizeStaffRole(role: unknown): StaffRole {
  return role === "manager" ? "manager" : "employee";
}