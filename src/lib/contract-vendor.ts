import bundledSeal from "@/data/default-vendor-seal.json";
import type { AppData, ContractVendorInfo } from "@/lib/types";

/** 도장 원본(컴투펫 인천본점) — scripts/build-vendor-seal.mjs 로 재생성 */
export function bundledDefaultVendor(): ContractVendorInfo {
  return {
    tradeName: "컴투펫 인천본점",
    representative: "양강원",
    address: "인천광역시 부평구 평천로 376, 2, 3층(갈산동)",
    phone: "0505-253-5114",
    registrationNo: "630-39-00946",
    sealDataUrl: bundledSeal.dataUrl,
  };
}

export function defaultContractVendor(): ContractVendorInfo {
  const bundled = bundledDefaultVendor();
  return {
    tradeName: bundled.tradeName,
    representative: bundled.representative,
    address: bundled.address,
    phone: bundled.phone,
    registrationNo: bundled.registrationNo,
    sealDataUrl: bundled.sealDataUrl,
  };
}

function isPlaceholderVendor(v: ContractVendorInfo): boolean {
  return (
    !v.sealDataUrl &&
    !v.registrationNo.trim() &&
    !v.representative.trim() &&
    (v.tradeName === "지니펫" || v.tradeName.trim() === "")
  );
}

export function normalizeContractVendor(
  input: Partial<ContractVendorInfo> | undefined,
): ContractVendorInfo {
  const fallback = defaultContractVendor();
  const base: ContractVendorInfo = {
    tradeName: String(input?.tradeName ?? fallback.tradeName).trim() || fallback.tradeName,
    representative: String(input?.representative ?? ""),
    address: String(input?.address ?? ""),
    phone: String(input?.phone ?? ""),
    registrationNo: String(input?.registrationNo ?? ""),
    sealDataUrl:
      typeof input?.sealDataUrl === "string" && input.sealDataUrl.length > 0
        ? input.sealDataUrl
        : null,
  };

  if (isPlaceholderVendor(base)) {
    return { ...bundledDefaultVendor() };
  }

  if (!base.sealDataUrl) {
    return { ...base, sealDataUrl: fallback.sealDataUrl };
  }

  const bundled = bundledDefaultVendor();
  if (
    bundled.sealDataUrl &&
    base.registrationNo === bundled.registrationNo &&
    base.tradeName.includes("컴투펫")
  ) {
    return { ...base, sealDataUrl: bundled.sealDataUrl };
  }

  return base;
}

export function resolveContractVendor(data: AppData): ContractVendorInfo {
  return normalizeContractVendor(data.contractVendor);
}