export const DEFAULT_TENANT_ID = "default";
export const DEFAULT_TENANT_DISPLAY_NAME = "지니펫";

/**
 * 화면용 업체명만 정리합니다.
 * - 업체 id `default`(기존 app_data) → 항상 「지니펫」
 * - DB에 「기본 업체 (기존 데이터)」처럼 저장돼 있어도 「(기존 데이터)」 등은 표시하지 않음
 * (데이터·테이블·id 는 그대로)
 */
export function normalizeTenantDisplayName(
  tenantId: string,
  name: string,
): string {
  if (tenantId === DEFAULT_TENANT_ID) {
    return DEFAULT_TENANT_DISPLAY_NAME;
  }

  const stripped = name
    .trim()
    .replace(/\s*\(\s*기존\s*데이터\s*\)\s*/gi, "")
    .replace(/\s*기존\s*데이터\s*/gi, "")
    .replace(/^기본\s*업체\s*/i, "")
    .trim();

  if (!stripped || /^기본\s*업체/i.test(name.trim())) {
    return DEFAULT_TENANT_DISPLAY_NAME;
  }

  return stripped;
}