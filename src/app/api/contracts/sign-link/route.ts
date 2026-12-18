import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  buildCustomerSignUrl,
  signLinkExpiryIso,
} from "@/lib/contract-sign";
import { requireTenantId } from "@/lib/auth/tenant-guard";
import {
  loadAppDataRemoteForTenant,
  saveAppDataRemoteForTenant,
} from "@/lib/store/remote-app-data";
import {
  getSupabaseConfigError,
  isSupabaseServerConfigured,
} from "@/lib/supabase/admin";
import { newId } from "@/lib/store/storage";
import type { AppData, ContractDocument } from "@/lib/types";

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      {
        error:
          getSupabaseConfigError() ??
          "Supabase가 설정되지 않아 고객 서명 링크를 만들 수 없습니다.",
      },
      { status: 503 },
    );
  }

  let body: { contractId?: string; regenerate?: boolean };
  try {
    body = (await request.json()) as { contractId?: string; regenerate?: boolean };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const tenantId = requireTenantId(user);
  if (!tenantId) {
    return NextResponse.json({ error: "업체를 먼저 선택해 주세요." }, { status: 403 });
  }

  const contractId = body.contractId?.trim();
  if (!contractId) {
    return NextResponse.json({ error: "contractId required" }, { status: 400 });
  }

  const data = await loadAppDataRemoteForTenant(tenantId);
  if (!data) {
    return NextResponse.json({ error: "Failed to load data" }, { status: 500 });
  }

  const idx = data.contractDocuments.findIndex((d) => d.id === contractId);
  if (idx < 0) {
    return NextResponse.json({ error: "Contract not found" }, { status: 404 });
  }

  const current = data.contractDocuments[idx]!;
  if (current.status === "void") {
    return NextResponse.json({ error: "취소된 계약입니다." }, { status: 400 });
  }
  if (current.status === "signed" && current.signatureDataUrl) {
    return NextResponse.json(
      { error: "이미 서명이 완료된 계약입니다." },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const token =
    body.regenerate || !current.signToken ? newId() : current.signToken;

  const updated: ContractDocument = {
    ...current,
    signToken: token,
    signTokenExpiresAt: signLinkExpiryIso(),
    status: "sent",
    sentAt: current.sentAt ?? now,
  };

  const next: AppData = {
    ...data,
    contractDocuments: data.contractDocuments.map((d, i) =>
      i === idx ? updated : d,
    ),
  };

  const saved = await saveAppDataRemoteForTenant(tenantId, next);
  if (!saved) {
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }

  const origin = new URL(request.url).origin;
  const url = buildCustomerSignUrl(token, origin, tenantId);

  return NextResponse.json({
    url,
    contract: updated,
    expiresAt: updated.signTokenExpiresAt,
  });
}