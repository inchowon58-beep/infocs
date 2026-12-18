import bundledSeal from "@/data/default-vendor-seal.json";
import type { AppData, ContractVendorInfo } from "@/lib/types";

const LEGACY_COM2PET_REG = "630-39-00946";

/** 기본 도장·상호 (INFOCS) — scripts/build-infocs-seal.mjs 로 재생성 */
export function bundledDefaultVendor(): ContractVendorInfo {
  return {
    tradeName: "인포씨에스 (INFOCS)",
    representative: "",
    address: "",
    phone: "",
    registrationNo: "",
    sealDataUrl: bundledSeal.dataUrl,
  };
}

export function defaultContractVendor(): ContractVendorInfo {
  return { ...bundledDefaultVendor() };
}

function isPlaceholderVendor(v: ContractVendorInfo): boolean {
  return (
    !v.sealDataUrl &&
    !v.registrationNo.trim() &&
    !v.representative.trim() &&
    (v.tradeName === "지니펫" ||
      v.tradeName === "샘플 매장" ||
      v.tradeName.trim() === "")
  );
}

function isLegacyCom2petVendor(v: ContractVendorInfo): boolean {
  return (
    v.tradeName.includes("컴투펫") ||
    v.registrationNo === LEGACY_COM2PET_REG ||
    v.representative === "양강원"
  );
}

export function normalizeContractVendor(
  input: Partial<ContractVendorInfo> | undefined,
): ContractVendorInfo {
  const fallback = defaultContractVendor();
  const base: ContractVendorInfo = {
    tradeName:
      String(input?.tradeName ?? fallback.tradeName).trim() || fallback.tradeName,
    representative: String(input?.representative ?? ""),
    address: String(input?.address ?? ""),
    phone: String(input?.phone ?? ""),
    registrationNo: String(input?.registrationNo ?? ""),
    sealDataUrl:
      typeof input?.sealDataUrl === "string" && input.sealDataUrl.length > 0
        ? input.sealDataUrl
        : null,
  };

  if (isPlaceholderVendor(base) || isLegacyCom2petVendor(base)) {
    return {
      ...bundledDefaultVendor(),
      representative: base.representative || fallback.representative,
      address: base.address,
      phone: base.phone,
      registrationNo:
        base.registrationNo && !isLegacyCom2petVendor(base)
          ? base.registrationNo
          : fallback.registrationNo,
      tradeName:
        base.tradeName &&
        !base.tradeName.includes("컴투펫") &&
        base.tradeName !== "샘플 매장"
          ? base.tradeName
          : fallback.tradeName,
    };
  }

  if (!base.sealDataUrl) {
    return { ...base, sealDataUrl: fallback.sealDataUrl };
  }

  return base;
}

export function resolveContractVendor(data: AppData): ContractVendorInfo {
  return normalizeContractVendor(data.contractVendor);
}