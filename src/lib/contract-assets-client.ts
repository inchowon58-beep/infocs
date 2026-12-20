import { isContractImageDataUrl } from "@/lib/contract-asset-url";
import { isRemoteAppDataEnabled } from "@/lib/store/data-source";

async function postAsset(body: Record<string, unknown>): Promise<string> {
  const res = await fetch("/api/contracts/assets/upload", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as {
    url?: string;
    error?: string;
  };
  if (!res.ok || !json.url) {
    throw new Error(json.error ?? `이미지 업로드 실패 (${res.status})`);
  }
  return json.url;
}

/** Supabase 미사용 시 data URL 그대로 반환 */
export async function resolveVendorSealForSave(
  sealDataUrl: string | null,
): Promise<string | null> {
  if (!sealDataUrl) return null;
  if (!isRemoteAppDataEnabled() || !isContractImageDataUrl(sealDataUrl)) {
    return sealDataUrl;
  }
  return postAsset({ kind: "vendor_seal", imageDataUrl: sealDataUrl });
}

export async function resolveSignatureForSave(
  contractId: string,
  signatureDataUrl: string,
): Promise<string> {
  if (!isRemoteAppDataEnabled() || !isContractImageDataUrl(signatureDataUrl)) {
    return signatureDataUrl;
  }
  return postAsset({
    kind: "signature",
    contractId,
    imageDataUrl: signatureDataUrl,
  });
}

export async function removeStoredContractAsset(
  publicUrl: string | null | undefined,
): Promise<void> {
  if (!publicUrl || !isRemoteAppDataEnabled()) return;
  if (isContractImageDataUrl(publicUrl)) return;
  await fetch("/api/contracts/assets/upload", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ removeUrl: publicUrl }),
  });
}