import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { requireTenantId } from "@/lib/auth/tenant-guard";
import {
  loadFullAppDataForTenant,
  saveAppDataBlobForTenant,
} from "@/lib/store/entity-remote";
import {
  getSupabaseConfigError,
  isSupabaseServerConfigured,
} from "@/lib/supabase/admin";
import { migrateContractImagesInAppData } from "@/lib/contract-assets";
import { getServerSeed } from "@/lib/store/storage";
import { appDataForRemoteSave } from "@/lib/store/remote-payload";
import { normalizeAppData } from "@/lib/store/storage";
import type { AppData } from "@/lib/types";

export async function GET() {
  try {
    const user = await getSession();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantId = requireTenantId(user);
    if (!tenantId) {
      return NextResponse.json(
        { error: "업체를 먼저 선택해 주세요.", code: "TENANT_REQUIRED" },
        { status: 403 },
      );
    }

    if (!isSupabaseServerConfigured()) {
      return NextResponse.json(
        {
          error:
            getSupabaseConfigError() ??
            "Supabase server env not configured (URL·SERVICE_ROLE_KEY 확인)",
        },
        { status: 503 },
      );
    }

    const data = await loadFullAppDataForTenant(tenantId);
    if (!data) {
      return NextResponse.json(
        { error: "Failed to load app data" },
        { status: 500 },
      );
    }

    return NextResponse.json({ data, tenantId });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal error";
    console.error("[app-data] GET", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenantId = requireTenantId(user);
  if (!tenantId) {
    return NextResponse.json(
      { error: "업체를 먼저 선택해 주세요.", code: "TENANT_REQUIRED" },
      { status: 403 },
    );
  }

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      {
        error:
          getSupabaseConfigError() ??
          "Supabase server env not configured (URL·SERVICE_ROLE_KEY 확인)",
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = normalizeAppData(
    (body as { data?: AppData }).data ?? body,
  );
  const forDb = appDataForRemoteSave(parsed);
  const { data: blobForDb } = await migrateContractImagesInAppData(tenantId, {
    ...getServerSeed(),
    ...forDb,
    contractDocuments: parsed.contractDocuments ?? [],
  });

  try {
    const saved = await saveAppDataBlobForTenant(tenantId, blobForDb);
    if (!saved) {
      return NextResponse.json({ error: "Failed to save" }, { status: 500 });
    }
    return NextResponse.json({
      data: saved,
      syncedAt: new Date().toISOString(),
      tenantId,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to save";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}