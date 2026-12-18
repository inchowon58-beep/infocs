/** 업체 ID → Supabase 테이블명 (예: genipet → tm_genipet_app_data) */
export function sanitizeTenantId(id: string): string {
  const s = id
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
  return s.slice(0, 40) || "tenant";
}

export function tenantDataTableForId(tenantId: string): string {
  const safe = sanitizeTenantId(tenantId);
  if (safe === "default") return "app_data";
  return `tm_${safe}_app_data`;
}

export function isValidTenantIdInput(id: string): boolean {
  const safe = sanitizeTenantId(id);
  return safe.length >= 2 && safe === id.trim().toLowerCase().replace(/_+/g, "_");
}