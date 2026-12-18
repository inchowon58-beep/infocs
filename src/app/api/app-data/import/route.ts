import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { requireTenantId } from "@/lib/auth/tenant-guard";
import { saveAppDataRemoteForTenant } from "@/lib/store/remote-app-data";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";
import { normalizeAppData } from "@/lib/store/storage";
import type { AppData } from "@/lib/types";

/** 마스터 전용: 브라우저 localStorage 백업을 Supabase 로 한 번에 올릴 때 */
export async function POST(request: Request) {
  const user = await getSession();
  if (!user || user.role !== "master") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantId = requireTenantId(user);
  if (!tenantId) {
    return NextResponse.json({ error: "업체를 먼저 선택해 주세요." }, { status: 403 });
  }

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase server env not configured" },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = normalizeAppData(
    (body as { data?: AppData }).data ?? body,
  );

  const saved = await saveAppDataRemoteForTenant(tenantId, parsed);
  if (!saved) {
    return NextResponse.json({ error: "Failed to import" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, data: saved });
}