/** Vercel/로컬 env 에서 흔한 오입력(trim, 따옴표, 대시보드 URL, /rest/v1) 보정 */
export function normalizeSupabaseUrl(raw: string | undefined): string {
  if (!raw) return "";
  let u = raw.trim().replace(/^["']|["']$/g, "");
  if (!u) return "";

  const dashboard = u.match(
    /supabase\.com\/dashboard\/project\/([a-z0-9]+)/i,
  );
  if (dashboard) {
    u = `https://${dashboard[1]}.supabase.co`;
  }

  if (!/^https?:\/\//i.test(u)) {
    u = `https://${u}`;
  }

  u = u.replace(/\/+$/, "");
  u = u.replace(/\/rest\/v1$/i, "");

  return u;
}

export function normalizeSupabaseKey(raw: string | undefined): string {
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "");
}

export function validateSupabaseUrl(url: string): string | null {
  if (!url) return "NEXT_PUBLIC_SUPABASE_URL 이 비어 있습니다.";
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith(".supabase.co")) {
      return (
        "NEXT_PUBLIC_SUPABASE_URL 은 https://프로젝트ID.supabase.co 형식이어야 합니다. " +
        "대시보드 주소(supabase.com/dashboard/...)를 넣지 마세요."
      );
    }
    if (parsed.pathname && parsed.pathname !== "/") {
      return (
        "NEXT_PUBLIC_SUPABASE_URL 끝에 경로(/rest/v1 등)가 붙어 있습니다. " +
        "Project Settings → API 의 Project URL 만 복사하세요."
      );
    }
  } catch {
    return "NEXT_PUBLIC_SUPABASE_URL 이 올바른 URL 이 아닙니다.";
  }
  return null;
}