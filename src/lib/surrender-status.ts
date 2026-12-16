export const SURRENDER_STATUSES = ["보호중", "입양완료", "폐사"] as const;
export type SurrenderStatus = (typeof SURRENDER_STATUSES)[number];

const CLOSED: SurrenderStatus[] = ["입양완료", "폐사"];

/** 예전 데이터·자유 입력 값을 표준 상태로 맞춤 */
export function normalizeSurrenderStatus(status: string | undefined): SurrenderStatus {
  const s = (status ?? "").trim();
  if (s === "입양완료" || s === "재입양 완료") return "입양완료";
  if (s === "폐사") return "폐사";
  if (s === "보호중") return "보호중";
  if (CLOSED.some((c) => s.includes(c))) return "입양완료";
  if (s.includes("폐사")) return "폐사";
  return "보호중";
}

export function isSurrenderInCare(status: string | undefined): boolean {
  return normalizeSurrenderStatus(status) === "보호중";
}