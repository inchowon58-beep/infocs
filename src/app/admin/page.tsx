import { redirect } from "next/navigation";

/** 구 /admin → 플랫폼 관리 또는 대시보드 */
export default function AdminAliasPage() {
  redirect("/platform");
}