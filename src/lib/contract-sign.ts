import type { ContractDocument } from "@/lib/types";

export const SIGN_LINK_TTL_DAYS = 14;

export function buildCustomerSignUrl(
  token: string,
  origin: string,
  tenantId?: string,
): string {
  const base = origin.replace(/\/+$/, "");
  if (tenantId && tenantId !== "default") {
    return `${base}/sign/${encodeURIComponent(tenantId)}/${encodeURIComponent(token)}`;
  }
  return `${base}/sign/${encodeURIComponent(token)}`;
}

export function signTokenExpired(doc: ContractDocument): boolean {
  if (!doc.signTokenExpiresAt) return false;
  return new Date(doc.signTokenExpiresAt).getTime() < Date.now();
}

export function findContractBySignToken(
  documents: ContractDocument[],
  token: string,
): ContractDocument | undefined {
  return documents.find((d) => d.signToken === token);
}

/** 고객 링크로 계약서 조회 가능 여부 */
export function canViewContractBySignToken(
  doc: ContractDocument,
  token: string,
): boolean {
  if (doc.signToken !== token || doc.status === "void") return false;
  if (signTokenExpired(doc) && doc.status !== "signed") return false;
  return true;
}

/** 원격 서명 제출 가능 여부 */
export function canSubmitCustomerSignature(
  doc: ContractDocument,
  token: string,
): boolean {
  if (doc.signToken !== token) return false;
  if (doc.status === "void" || doc.signatureDataUrl) return false;
  if (doc.status !== "sent" && doc.status !== "draft") return false;
  if (signTokenExpired(doc)) return false;
  return true;
}

export function isValidSignatureDataUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (!value.startsWith("data:image/png;base64,")) return false;
  if (value.length > 2_500_000) return false;
  return true;
}

export function signLinkExpiryIso(from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + SIGN_LINK_TTL_DAYS);
  return d.toISOString();
}