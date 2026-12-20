import { NextResponse } from "next/server";
import {
  deleteContractAssetByUrl,
  isContractImageDataUrl,
  uploadContractSignature,
  uploadVendorSeal,
} from "@/lib/contract-assets";
import { getSession } from "@/lib/auth/session";
import { requireTenantId } from "@/lib/auth/tenant-guard";
import {
  getSupabaseConfigError,
  isSupabaseServerConfigured,
} from "@/lib/supabase/admin";

type Body = {
  kind?: string;
  contractId?: string;
  imageDataUrl?: string;
  removeUrl?: string;
};

/** 도장·대면 서명 — data URL 업로드 후 Storage 공개 URL 반환 */
export async function POST(request: Request) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantId = requireTenantId(user);
  if (!tenantId) {
    return NextResponse.json(
      { error: "업체를 먼저 선택해 주세요." },
      { status: 403 },
    );
  }

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      {
        error:
          getSupabaseConfigError() ??
          "Supabase Storage를 사용할 수 없습니다.",
      },
      { status: 503 },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.removeUrl) {
    await deleteContractAssetByUrl(body.removeUrl);
    return NextResponse.json({ ok: true });
  }

  const imageDataUrl = body.imageDataUrl;
  if (!imageDataUrl || !isContractImageDataUrl(imageDataUrl)) {
    return NextResponse.json(
      { error: "PNG 등 이미지 data URL이 필요합니다." },
      { status: 400 },
    );
  }

  try {
    if (body.kind === "vendor_seal") {
      const url = await uploadVendorSeal(tenantId, imageDataUrl);
      return NextResponse.json({ url });
    }
    if (body.kind === "signature") {
      const contractId = body.contractId?.trim();
      if (!contractId) {
        return NextResponse.json(
          { error: "contractId required" },
          { status: 400 },
        );
      }
      const url = await uploadContractSignature(
        tenantId,
        contractId,
        imageDataUrl,
      );
      return NextResponse.json({ url });
    }
    return NextResponse.json({ error: "Unknown kind" }, { status: 400 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}