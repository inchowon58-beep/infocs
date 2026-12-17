/** 클라이언트: Supabase 경유 API 로 데이터를 쓸지 여부 */
export function isRemoteAppDataEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_USE_SUPABASE_DATA === "false") {
    return false;
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return false;
  }
  if (process.env.NEXT_PUBLIC_USE_SUPABASE_DATA === "true") {
    return true;
  }
  return true;
}