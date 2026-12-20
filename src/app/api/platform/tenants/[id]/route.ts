import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { normalizeTenantModules } from "@/lib/tenant/modules";
import { getTenantById, updateTenantModules } from "@/lib/tenant/registry";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user || !canAccessPlatformAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const tenant = await getTenantById(id);
  if (!tenant) {
    return NextResponse.json({ error: "업체 없음" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const raw = (body as { enabledModules?: unknown }).enabledModules;
  if (!raw || typeof raw !== "object") {
    return NextResponse.json(
      { error: "enabledModules 객체가 필요합니다." },
      { status: 400 },
    );
  }

  const enabledModules = normalizeTenantModules({
    ...tenant.enabledModules,
    ...(raw as Record<string, unknown>),
  });

  const atLeastOne =
    enabledModules.dogAdoption ||
    enabledModules.catAdoption ||
    enabledModules.hotel ||
    enabledModules.surrender;
  if (!atLeastOne) {
    return NextResponse.json(
      { error: "최소 한 가지 사용 메뉴는 켜 두어야 합니다." },
      { status: 400 },
    );
  }

  const result = await updateTenantModules(id, enabledModules);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    tenant: {
      id: result.tenant.id,
      name: result.tenant.name,
      enabledModules: result.tenant.enabledModules,
    },
  });
}