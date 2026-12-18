import { NextResponse } from "next/server";
import { handleSignGet, handleSignPost } from "@/lib/contract-sign-api";
import {
  getSupabaseConfigError,
  isSupabaseServerConfigured,
} from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ tenantId: string; token: string }> },
) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: getSupabaseConfigError() ?? "Server not configured" },
      { status: 503 },
    );
  }
  const { tenantId, token } = await context.params;
  return handleSignGet(token, tenantId);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ tenantId: string; token: string }> },
) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: getSupabaseConfigError() ?? "Server not configured" },
      { status: 503 },
    );
  }
  const { tenantId, token } = await context.params;
  let body: { signatureDataUrl?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof body.signatureDataUrl !== "string") {
    return NextResponse.json({ error: "서명 이미지가 올바르지 않습니다." }, {
      status: 400,
    });
  }
  return handleSignPost(token, body.signatureDataUrl, tenantId);
}