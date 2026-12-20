import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { normalizeTenantModules } from "@/lib/tenant/modules";
import { createTenant, listActiveTenants } from "@/lib/tenant/registry";
import { sanitizeTenantId } from "@/lib/tenant/table-name";

export async function GET() {
  const user = await getSession();
  if (!user || !canAccessPlatformAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenants = await listActiveTenants();
  return NextResponse.json({
    tenants: tenants.map((t) => ({
      id: t.id,
      name: t.name,
      dataTable: t.dataTable,
      masterUsername: t.masterUsername,
      active: t.active,
      createdAt: t.createdAt,
      enabledModules: t.enabledModules,
    })),
  });
}

export async function POST(request: Request) {
  const user = await getSession();
  if (!user || !canAccessPlatformAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    id?: string;
    name?: string;
    masterUsername?: string;
    masterPassword?: string;
    enabledModules?: unknown;
  };

  const id = sanitizeTenantId(body.id ?? "");
  const name = body.name?.trim() ?? "";
  const masterUsername = body.masterUsername?.trim() ?? "";
  const masterPassword = body.masterPassword ?? "";

  if (!id || id.length < 2) {
    return NextResponse.json(
      { error: "업체 ID는 영문 소문자·숫자·_ 로 2자 이상이어야 합니다." },
      { status: 400 },
    );
  }
  if (!name) {
    return NextResponse.json({ error: "업체명을 입력해 주세요." }, { status: 400 });
  }
  if (!masterUsername || !masterPassword) {
    return NextResponse.json(
      { error: "업체 마스터 아이디·비밀번호를 입력해 주세요." },
      { status: 400 },
    );
  }

  const enabledModules = normalizeTenantModules(body.enabledModules);
  if (
    !enabledModules.dogAdoption &&
    !enabledModules.catAdoption &&
    !enabledModules.hotel &&
    !enabledModules.surrender
  ) {
    return NextResponse.json(
      { error: "최소 한 가지 사용 메뉴를 선택해 주세요." },
      { status: 400 },
    );
  }

  const result = await createTenant({
    id,
    name,
    masterUsername,
    masterPassword,
    enabledModules,
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    tenant: {
      id: result.tenant.id,
      name: result.tenant.name,
      dataTable: result.tenant.dataTable,
      masterUsername: result.tenant.masterUsername,
      enabledModules: result.tenant.enabledModules,
    },
  });
}