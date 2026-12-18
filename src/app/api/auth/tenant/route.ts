import { NextResponse } from "next/server";
import { sessionWithTenant } from "@/lib/auth/resolve-login";
import { COOKIE_NAME, createSessionToken } from "@/lib/auth/jwt";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { getTenantById } from "@/lib/tenant/registry";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { tenantId?: string };
  const tenantId = body.tenantId?.trim();
  if (!tenantId) {
    return NextResponse.json({ error: "tenantId required" }, { status: 400 });
  }

  const tenant = await getTenantById(tenantId);
  if (!tenant || !tenant.active) {
    return NextResponse.json({ error: "업체를 찾을 수 없습니다." }, { status: 404 });
  }

  if (!canAccessPlatformAdmin(session)) {
    return NextResponse.json(
      { error: "업체 전환은 플랫폼 관리자만 가능합니다." },
      { status: 403 },
    );
  }

  const user = sessionWithTenant(session, tenant);
  const token = await createSessionToken(user);

  const redirect =
    user.role === "master" || user.role === "manager" ? "/dashboard" : "/my";

  const response = NextResponse.json({ user, redirect });
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}