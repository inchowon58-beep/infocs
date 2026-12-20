import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { getTenantById } from "@/lib/tenant/registry";
import { resetTenantToDemoData } from "@/lib/store/entity-remote";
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

  try {
    const saved = await resetTenantToDemoData(id);
    return NextResponse.json({
      ok: true,
      tenantId: id,
      counts: {
        adoptions: saved.adoptions.length,
        surrenders: saved.surrenders.length,
        hotels: saved.hotels.length,
      },
      message:
        "분양·파양·호텔 등 업무 데이터를 삭제하고 샘플만 남겼습니다. ERP를 연 탭이 있으면 새로고침하세요. 전화번호는 010-111-1111 로 마스킹되었습니다.",
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "초기화 실패";
    console.error("[reset-demo]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}