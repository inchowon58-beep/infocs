import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { createDemoAppData } from "@/lib/demo-app-data";
import { getTenantById } from "@/lib/tenant/registry";
import {
  loadAppDataRemoteForTenant,
  saveAppDataRemoteForTenant,
} from "@/lib/store/remote-app-data";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSession();
  if (!user || !canAccessPlatformAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const { id } = await context.params;
  const tenant = await getTenantById(id);
  if (!tenant) {
    return NextResponse.json({ error: "업체 없음" }, { status: 404 });
  }

  void (await loadAppDataRemoteForTenant(id));
  const next = createDemoAppData();
  const saved = await saveAppDataRemoteForTenant(id, next);
  if (!saved) {
    return NextResponse.json({ error: "저장 실패" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    tenantId: id,
    message: "샘플 데이터로 초기화했습니다. 전화번호는 010-111-1111 로 마스킹되었습니다.",
  });
}