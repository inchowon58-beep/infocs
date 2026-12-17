import { createSeedData } from "@/lib/seed";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { AppData } from "@/lib/types";
import { DATA_VERSION, normalizeAppData } from "@/lib/store/storage";

const ROW_ID = "default";

/** 서버: Supabase 에서 AppData 로드 (없으면 시드 후 저장) */
export async function loadAppDataRemote(): Promise<AppData | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;

  const { data: row, error } = await sb
    .from("app_data")
    .select("payload, data_version")
    .eq("id", ROW_ID)
    .maybeSingle();

  if (error) {
    console.error("[app_data] load failed", error.message);
    return null;
  }

  if (!row?.payload) {
    const seed = createSeedData();
    const saved = await saveAppDataRemote(seed);
    return saved ?? seed;
  }

  return normalizeAppData(row.payload);
}

export async function saveAppDataRemote(
  data: AppData,
): Promise<AppData | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;

  const payload = normalizeAppData(data);
  const { error } = await sb.from("app_data").upsert(
    {
      id: ROW_ID,
      data_version: DATA_VERSION,
      payload: payload as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) {
    console.error("[app_data] save failed", error.message, error.details);
    if (error.message.includes("Invalid path")) {
      throw new Error(
        "Supabase Project URL 이 잘못되었습니다. Vercel의 NEXT_PUBLIC_SUPABASE_URL 을 " +
          "https://프로젝트ID.supabase.co 만 넣고 Redeploy 하세요. (/rest/v1·대시보드 URL 금지)",
      );
    }
    if (error.message.toLowerCase().includes("permission denied")) {
      throw new Error(
        "DB 권한 오류: (1) Vercel SUPABASE_SERVICE_ROLE_KEY 에 Secret(sb_secret_) 또는 service_role 키인지 확인 " +
          "(Publishable/anon 금지). (2) Supabase SQL Editor에서 supabase/fix-app-data-grants.sql 실행.",
      );
    }
    throw new Error(error.message);
  }

  return payload;
}