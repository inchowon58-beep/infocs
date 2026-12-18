import { redirect } from "next/navigation";

/** 파양 재고는 파양관리 메뉴로 통합 */
export default function InventorySurrenderPage() {
  redirect("/surrender");
}