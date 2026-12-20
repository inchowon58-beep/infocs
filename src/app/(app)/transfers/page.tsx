"use client";

import { InterTenantTransferManager } from "@/components/transfers/InterTenantTransferManager";
import { useSession } from "@/components/layout/AppShell";

export default function TransfersPage() {
  const user = useSession();
  if (!user) {
    return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  }
  return (
    <InterTenantTransferManager currentTenantId={user.tenantId} />
  );
}