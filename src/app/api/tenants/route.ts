import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  canAccessPlatformAdmin,
  needsTenantSelection,
} from "@/lib/auth/tenant-guard";
import { normalizeTenantDisplayName } from "@/lib/tenant/display-name";
import { listActiveTenants } from "@/lib/tenant/registry";

export async function GET() {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenants = await listActiveTenants();
  const summaries = tenants.map((t) => ({
    id: t.id,
    name: normalizeTenantDisplayName(t.id, t.name),
    dataTable: t.dataTable,
  }));

  if (canAccessPlatformAdmin(user) || needsTenantSelection(user)) {
    return NextResponse.json({ tenants: summaries });
  }

  if (user.tenantId) {
    return NextResponse.json({
      tenants: summaries.filter((t) => t.id === user.tenantId),
    });
  }

  return NextResponse.json({ tenants: summaries });
}