/** 도장·서명 필드에 들어갈 수 있는 값 형식 (클라이언트·서버 공통) */

export function isContractImageDataUrl(
  value: string | null | undefined,
): boolean {
  return typeof value === "string" && value.startsWith("data:image/");
}

export function isStoredContractImageUrl(
  value: string | null | undefined,
): boolean {
  if (typeof value !== "string" || value.length === 0) return false;
  if (isContractImageDataUrl(value)) return false;
  return value.startsWith("http://") || value.startsWith("https://");
}