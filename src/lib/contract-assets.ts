import {
  isContractImageDataUrl,
  isStoredContractImageUrl,
} from "@/lib/contract-asset-url";
import { getSupabaseAdmin, isSupabaseServerConfigured } from "@/lib/supabase/admin";
import { normalizeSupabaseUrl } from "@/lib/supabase/env";
import type { AppData, ContractDocument, ContractVendorInfo } from "@/lib/types";

export {
  isContractImageDataUrl,
  isStoredContractImageUrl,
} from "@/lib/contract-asset-url";

export const CONTRACT_ASSETS_BUCKET = "erp-contract-assets";

const MAX_IMAGE_BYTES = 2_000_000;

export function publicUrlForContractAsset(objectPath: string): string {
  const base = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const path = objectPath.replace(/^\/+/, "");
  return `${base}/storage/v1/object/public/${CONTRACT_ASSETS_BUCKET}/${path}`;
}

export function vendorSealObjectPath(tenantId: string): string {
  return `${tenantId}/seals/vendor.png`;
}

export function signatureObjectPath(
  tenantId: string,
  contractId: string,
): string {
  return `${tenantId}/signatures/${contractId}.png`;
}

type ParsedDataUrl = {
  buffer: Buffer;
  contentType: string;
};

export function parseImageDataUrl(dataUrl: string): ParsedDataUrl | null {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i.exec(dataUrl);
  if (!match) return null;
  const contentType = match[1]!.toLowerCase();
  const b64 = match[2]!.replace(/\s/g, "");
  const buffer = Buffer.from(b64, "base64");
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) return null;
  return { buffer, contentType };
}

export function extensionForContentType(contentType: string): string {
  switch (contentType) {
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "png";
  }
}

export async function uploadContractAsset(
  objectPath: string,
  dataUrl: string,
): Promise<string> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    throw new Error("Supabase not configured");
  }
  const parsed = parseImageDataUrl(dataUrl);
  if (!parsed) {
    throw new Error("Invalid image data");
  }

  let path = objectPath.replace(/^\/+/, "");
  if (!path.includes(".")) {
    path = `${path}.${extensionForContentType(parsed.contentType)}`;
  }

  const { error } = await sb.storage
    .from(CONTRACT_ASSETS_BUCKET)
    .upload(path, parsed.buffer, {
      contentType: parsed.contentType,
      upsert: true,
      cacheControl: "3600",
    });

  if (error) {
    throw new Error(error.message);
  }

  return publicUrlForContractAsset(path);
}

export async function deleteContractAssetByUrl(
  publicUrl: string | null | undefined,
): Promise<void> {
  if (!publicUrl || !isStoredContractImageUrl(publicUrl)) return;
  const sb = getSupabaseAdmin();
  if (!sb) return;

  const marker = `/storage/v1/object/public/${CONTRACT_ASSETS_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx < 0) return;
  const objectPath = decodeURIComponent(publicUrl.slice(idx + marker.length));
  await sb.storage.from(CONTRACT_ASSETS_BUCKET).remove([objectPath]);
}

export async function uploadVendorSeal(
  tenantId: string,
  imageDataUrl: string,
): Promise<string> {
  return uploadContractAsset(vendorSealObjectPath(tenantId), imageDataUrl);
}

export async function uploadContractSignature(
  tenantId: string,
  contractId: string,
  imageDataUrl: string,
): Promise<string> {
  return uploadContractAsset(
    signatureObjectPath(tenantId, contractId),
    imageDataUrl,
  );
}

async function migrateVendorSeal(
  tenantId: string,
  vendor: ContractVendorInfo,
): Promise<{ vendor: ContractVendorInfo; changed: boolean }> {
  if (!isContractImageDataUrl(vendor.sealDataUrl)) {
    return { vendor, changed: false };
  }
  const url = await uploadVendorSeal(tenantId, vendor.sealDataUrl!);
  return { vendor: { ...vendor, sealDataUrl: url }, changed: true };
}

async function migrateDocSignature(
  tenantId: string,
  doc: ContractDocument,
): Promise<{ doc: ContractDocument; changed: boolean }> {
  if (!isContractImageDataUrl(doc.signatureDataUrl)) {
    return { doc, changed: false };
  }
  const url = await uploadContractSignature(
    tenantId,
    doc.id,
    doc.signatureDataUrl!,
  );
  return { doc: { ...doc, signatureDataUrl: url }, changed: true };
}

/** data URL → Storage URL (서버 전용). 변경 있으면 true */
export async function migrateContractImagesInAppData(
  tenantId: string,
  data: AppData,
): Promise<{ data: AppData; migrated: boolean }> {
  if (!isSupabaseServerConfigured()) {
    return { data, migrated: false };
  }

  let migrated = false;
  let contractVendor = data.contractVendor;
  const vendorResult = await migrateVendorSeal(tenantId, contractVendor);
  if (vendorResult.changed) {
    contractVendor = vendorResult.vendor;
    migrated = true;
  }

  const contractDocuments: ContractDocument[] = [];
  for (const doc of data.contractDocuments) {
    const r = await migrateDocSignature(tenantId, doc);
    contractDocuments.push(r.doc);
    if (r.changed) migrated = true;
  }

  if (!migrated) {
    return { data, migrated: false };
  }

  return {
    data: { ...data, contractVendor, contractDocuments },
    migrated: true,
  };
}

export function contractAssetsStorageEnabled(): boolean {
  return isSupabaseServerConfigured();
}