import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { canViewTransfer, isMasterOfTenant } from "@/lib/inter-tenant-transfer/auth";
import { getTransferById } from "@/lib/inter-tenant-transfer/transfer-store";
import { markTransferRejected } from "@/lib/inter-tenant-transfer/transfer-store";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const { id } = await context.params;
  const transfer = await getTransferById(id);
  if (!transfer) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (
    !canViewTransfer(user, transfer.fromTenantId, transfer.toTenantId) ||
    (!canAccessPlatformAdmin(user) &&
      !(await isMasterOfTenant(user, transfer.fromTenantId)) &&
      !(await isMasterOfTenant(user, transfer.toTenantId)))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { reason?: string };
  try {
    body = (await request.json()) as { reason?: string };
  } catch {
    body = {};
  }

  try {
    await markTransferRejected(
      id,
      user.username,
      body.reason?.trim() || "거절",
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "거절 실패";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}