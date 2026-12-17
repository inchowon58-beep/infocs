import { findStaff, resolveSessionUser } from "@/lib/permissions";
import { phonesForUser } from "@/lib/phone-calls";
import type { AppData, PhoneCallDailyEntry, SessionUser } from "@/lib/types";

function mergePhoneLogsForStaff(
  prev: AppData,
  next: AppData,
  username: string,
): PhoneCallDailyEntry[] {
  const owned = new Set(
    phonesForUser(prev.salesPhones ?? [], username).map((p) => p.id),
  );
  const kept = (prev.phoneCallLogs ?? []).filter((e) => !owned.has(e.phoneId));
  const mine = (next.phoneCallLogs ?? []).filter((e) => owned.has(e.phoneId));
  return [...kept, ...mine];
}

/** 비마스터 저장 시 금융·권한 필드 변경을 차단 */
export function enforceCommitPermissions(
  prev: AppData,
  next: AppData,
  jwtUser: SessionUser | null,
): AppData {
  const user = resolveSessionUser(jwtUser, prev);
  if (!user || user.role === "master") return next;

  const staff = findStaff(prev, user.username);
  const masterOnly: Partial<AppData> = {
    employees: prev.employees,
    adjustments: prev.adjustments,
    fixedExpenses: prev.fixedExpenses,
    settings: prev.settings,
    promotions: prev.promotions,
    liveBroadcastMonthlyBonuses: prev.liveBroadcastMonthlyBonuses,
    contractTemplates: prev.contractTemplates,
    contractVendor: prev.contractVendor,
  };

  const phoneLogsOnly = {
    salesPhones: prev.salesPhones,
    phoneCallLogs: mergePhoneLogsForStaff(prev, next, user.username),
  };

  if (user.role === "manager") {
    return {
      ...next,
      ...masterOnly,
      salesPhones: prev.salesPhones,
      auditLogs: next.auditLogs,
    };
  }

  const ownsPhone = phonesForUser(prev.salesPhones ?? [], user.username).length > 0;

  if (!staff || !staff.canWrite) {
    return {
      ...next,
      ...masterOnly,
      adoptions: prev.adoptions,
      hotels: prev.hotels,
      surrenders: prev.surrenders,
      expenses: prev.expenses,
      intakeSuppliers: prev.intakeSuppliers,
      contractDocuments: prev.contractDocuments,
      ...(ownsPhone ? phoneLogsOnly : { phoneCallLogs: prev.phoneCallLogs }),
      auditLogs: next.auditLogs,
    };
  }

  return {
    ...next,
    ...masterOnly,
    expenses: prev.expenses,
    intakeSuppliers: prev.intakeSuppliers,
    ...(ownsPhone ? phoneLogsOnly : { phoneCallLogs: prev.phoneCallLogs }),
    auditLogs: next.auditLogs,
  };
}