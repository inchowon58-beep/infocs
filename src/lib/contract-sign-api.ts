import { NextResponse } from "next/server";
import {
  canSubmitCustomerSignature,
  canViewContractBySignToken,
  findContractBySignToken,
  isValidSignatureDataUrl,
} from "@/lib/contract-sign";
import {
  contractAssetsStorageEnabled,
  uploadContractSignature,
} from "@/lib/contract-assets";
import {
  loadFullAppDataForTenant,
  persistAppDataForTenant,
} from "@/lib/store/entity-remote";
import { findTenantIdBySignToken } from "@/lib/tenant/registry";
import type { AppData, ContractDocument, ContractVendorInfo } from "@/lib/types";

export type SignPayload = {
  contract: Pick<
    ContractDocument,
    | "title"
    | "kind"
    | "bodyRendered"
    | "customerName"
    | "customerPhone"
    | "customerAddress"
    | "amountSummary"
    | "createdAt"
    | "status"
    | "signatureDataUrl"
    | "signedAt"
  >;
  documentNo: string;
  vendor: ContractVendorInfo;
  canSign: boolean;
  expiresAt: string | null;
};

function publicContractView(doc: ContractDocument): SignPayload["contract"] {
  return {
    title: doc.title,
    kind: doc.kind,
    bodyRendered: doc.bodyRendered,
    customerName: doc.customerName,
    customerPhone: doc.customerPhone,
    customerAddress: doc.customerAddress,
    amountSummary: doc.amountSummary,
    createdAt: doc.createdAt,
    status: doc.status,
    signatureDataUrl: doc.signatureDataUrl,
    signedAt: doc.signedAt,
  };
}

async function resolveTenantForToken(
  token: string,
  tenantIdHint?: string,
): Promise<string | null> {
  if (tenantIdHint) return tenantIdHint;
  const found = await findTenantIdBySignToken(token);
  return found?.tenantId ?? null;
}

export async function handleSignGet(
  token: string,
  tenantIdHint?: string,
): Promise<NextResponse> {
  const tenantId = await resolveTenantForToken(token, tenantIdHint);
  if (!tenantId) {
    return NextResponse.json(
      { error: "유효하지 않거나 만료된 서명 링크입니다." },
      { status: 404 },
    );
  }

  const data = await loadFullAppDataForTenant(tenantId);
  if (!data) {
    return NextResponse.json({ error: "Failed to load" }, { status: 500 });
  }

  const doc = findContractBySignToken(data.contractDocuments, token);
  if (!doc || !canViewContractBySignToken(doc, token)) {
    return NextResponse.json(
      { error: "유효하지 않거나 만료된 서명 링크입니다." },
      { status: 404 },
    );
  }

  const payload: SignPayload = {
    contract: publicContractView(doc),
    documentNo: doc.id.slice(0, 8).toUpperCase(),
    vendor: data.contractVendor,
    canSign: canSubmitCustomerSignature(doc, token),
    expiresAt: doc.signTokenExpiresAt,
  };

  return NextResponse.json(payload);
}

export async function handleSignPost(
  token: string,
  signatureDataUrl: string,
  tenantIdHint?: string,
): Promise<NextResponse> {
  if (!isValidSignatureDataUrl(signatureDataUrl)) {
    return NextResponse.json({ error: "서명 이미지가 올바르지 않습니다." }, {
      status: 400,
    });
  }

  const tenantId = await resolveTenantForToken(token, tenantIdHint);
  if (!tenantId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const data = await loadFullAppDataForTenant(tenantId);
  if (!data) {
    return NextResponse.json({ error: "Failed to load" }, { status: 500 });
  }

  const idx = data.contractDocuments.findIndex((d) => d.signToken === token);
  if (idx < 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const doc = data.contractDocuments[idx]!;
  if (!canSubmitCustomerSignature(doc, token)) {
    return NextResponse.json(
      { error: "서명할 수 없는 상태이거나 링크가 만료되었습니다." },
      { status: 409 },
    );
  }

  const now = new Date().toISOString();
  let signatureRef = signatureDataUrl;
  if (contractAssetsStorageEnabled()) {
    signatureRef = await uploadContractSignature(
      tenantId,
      doc.id,
      signatureDataUrl,
    );
  }

  const updated: ContractDocument = {
    ...doc,
    signatureDataUrl: signatureRef,
    status: "signed",
    signedAt: now,
  };

  const next: AppData = {
    ...data,
    contractDocuments: data.contractDocuments.map((d, i) =>
      i === idx ? updated : d,
    ),
  };

  const saved = await persistAppDataForTenant(tenantId, next, data);
  if (!saved) {
    return NextResponse.json({ error: "저장에 실패했습니다." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    contract: publicContractView(updated),
    signedAt: now,
  });
}