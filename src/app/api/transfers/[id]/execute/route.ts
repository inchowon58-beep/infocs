import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { isMasterOfTenant } from "@/lib/inter-tenant-transfer/auth";
import {
  executeInterTenantTransfer,
  transferReadyForExecute,
} from "@/lib/inter-tenant-transfer/execute";
import { getTransferById } from "@/lib/inter-tenant-transfer/transfer-store";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";

export async function POST(
  _request: Request,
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

  const isPlatform = canAccessPlatformAdmin(user);
  const fromMaster = await isMasterOfTenant(user, transfer.fromTenantId);
  const toMaster = await isMasterOfTenant(user, transfer.toTenantId);

  if (!isPlatform && !fromMaster && !toMaster) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!transferReadyForExecute(transfer, isPlatform)) {
    return NextResponse.json(
      { error: "양쪽 업체 마스터 승인 후 실행할 수 있습니다." },
      { status: 409 },
    );
  }

  if (!isPlatform && transfer.status === "awaiting_approvals") {
    return NextResponse.json(
      { error: "상대 업체 마스터 승인이 필요합니다." },
      { status: 409 },
    );
  }

  try {
    const result = await executeInterTenantTransfer(transfer, {
      username: user.username,
      name: user.name,
    });
    return NextResponse.json({ transfer: result });
  } catch (e) {
    const message = e instanceof Error ? e.message : "실행 실패";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}