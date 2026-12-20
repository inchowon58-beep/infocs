/** 플랫폼에서 업체별로 켜고 끄는 운영 메뉴 */
export type TenantModules = {
  dogAdoption: boolean;
  catAdoption: boolean;
  hotel: boolean;
  surrender: boolean;
};

export const DEFAULT_TENANT_MODULES: TenantModules = {
  dogAdoption: true,
  catAdoption: true,
  hotel: true,
  surrender: true,
};

export const TENANT_MODULE_OPTIONS: {
  key: keyof TenantModules;
  label: string;
  description: string;
}[] = [
  { key: "dogAdoption", label: "강아지 분양", description: "강아지 분양·재고" },
  { key: "catAdoption", label: "고양이 분양", description: "고양이 분양·재고" },
  { key: "hotel", label: "호텔", description: "호텔·위탁 숙박" },
  { key: "surrender", label: "파양", description: "파양 접수·보유" },
];

export function normalizeTenantModules(raw: unknown): TenantModules {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_TENANT_MODULES };
  }
  const o = raw as Record<string, unknown>;
  return {
    dogAdoption: o.dogAdoption !== false,
    catAdoption: o.catAdoption !== false,
    hotel: o.hotel !== false,
    surrender: o.surrender !== false,
  };
}

export function modulesForSession(
  modules: TenantModules | undefined,
): TenantModules {
  return modules ? normalizeTenantModules(modules) : { ...DEFAULT_TENANT_MODULES };
}

export function isPathAllowedForModules(
  pathname: string,
  modules: TenantModules,
): boolean {
  const m = normalizeTenantModules(modules);
  if (pathname.startsWith("/adoptions/dog")) return m.dogAdoption;
  if (pathname.startsWith("/adoptions/cat")) return m.catAdoption;
  if (pathname.startsWith("/hotel")) return m.hotel;
  if (pathname.startsWith("/surrender")) return m.surrender;
  if (pathname.startsWith("/inventory")) {
    return m.dogAdoption || m.catAdoption;
  }
  if (pathname.startsWith("/transfers")) {
    return m.dogAdoption || m.catAdoption || m.surrender;
  }
  return true;
}

const NAV_HREF_MODULE: Record<string, keyof TenantModules | "inventory" | "transfers"> = {
  "/adoptions/dog": "dogAdoption",
  "/adoptions/cat": "catAdoption",
  "/hotel": "hotel",
  "/surrender": "surrender",
  "/inventory": "inventory",
  "/transfers": "transfers",
};

export function isNavHrefEnabled(
  href: string,
  modules: TenantModules,
): boolean {
  const m = normalizeTenantModules(modules);
  const key = NAV_HREF_MODULE[href];
  if (!key) return true;
  if (key === "inventory") return m.dogAdoption || m.catAdoption;
  if (key === "transfers") return m.dogAdoption || m.catAdoption || m.surrender;
  return m[key];
}

export function filterNavByModules<T extends { href: string }>(
  items: T[],
  modules: TenantModules | undefined,
): T[] {
  const m = modulesForSession(modules);
  return items.filter((item) => isNavHrefEnabled(item.href, m));
}