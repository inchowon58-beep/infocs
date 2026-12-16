import { redirect } from "next/navigation";

/** 관리자 진입 별칭 → 종합 대시보드 */
export default function AdminAliasPage() {
  redirect("/dashboard");
}