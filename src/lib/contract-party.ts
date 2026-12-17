import type { ContractKind } from "@/lib/types";

export function counterpartyRoleLabel(kind: ContractKind): string {
  switch (kind) {
    case "adoption":
      return "을 (분양 받는 자)";
    case "surrender":
      return "을 (기존 보호자)";
    case "hotel":
      return "을 (이용자)";
    default:
      return "을 (계약 상대방)";
  }
}