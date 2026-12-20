import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { createInterTenantTransfer } from "@/lib/inter-tenant-transfer/create";
import { listTransfers } from "@/lib/inter-tenant-transfer/transfer-store";
import { getTenantById, listActiveTenants } from "@/lib/tenant/registry";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";
import type { CreateTransferInput } from "@/lib/inter-tenant-transfer/create";

export async function GET(request: Request) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase 설정이 필요합니다." },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const scope = url.searchParams.get("scope");

  let tenantId: string | undefined;
  if (canAccessPlatformAdmin(user) && scope === "platform") {
    tenantId = undefined;
  } else {
    tenantId = user.tenantId ?? undefined;
    if (!tenantId) {
      return NextResponse.json(
        { error: "업체를 선택해 주세요." },
        { status: 403 },
      );
    }
  }

  const transfers = await listTransfers({ tenantId });
  const tenants = await listActiveTenants();
  const nameById = new Map(tenants.map((t) => [t.id, t.name]));

  return NextResponse.json({
    transfers: transfers.map((t) => ({
      ...t,
      fromTenantName: nameById.get(t.fromTenantId),
      toTenantName: nameById.get(t.toTenantId),
    })),
  });
}

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase 설정이 필요합니다." },
      { status: 503 },
    );
  }

  let body: CreateTransferInput;
  try {
    body = (await request.json()) as CreateTransferInput;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const transfer = await createInterTenantTransfer(user, body);
    const from = await getTenantById(transfer.fromTenantId);
    const to = await getTenantById(transfer.toTenantId);
    return NextResponse.json({
      transfer: {
        ...transfer,
        fromTenantName: from?.name,
        toTenantName: to?.name,
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "생성 실패";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}