import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { approveTransferForTenant } from "@/lib/inter-tenant-transfer/create";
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
  let body: { tenantId?: string };
  try {
    body = (await request.json()) as { tenantId?: string };
  } catch {
    body = {};
  }

  const tenantId = body.tenantId?.trim() || user.tenantId;
  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  try {
    const transfer = await approveTransferForTenant(user, id, tenantId);
    return NextResponse.json({ transfer });
  } catch (e) {
    const message = e instanceof Error ? e.message : "승인 실패";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}