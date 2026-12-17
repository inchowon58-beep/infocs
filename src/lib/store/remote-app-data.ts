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
    throw new Error(error.message);
  }

  return payload;
}