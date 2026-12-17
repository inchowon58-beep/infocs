import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  loadAppDataRemote,
  saveAppDataRemote,
} from "@/lib/store/remote-app-data";
import {
  getSupabaseConfigError,
  isSupabaseServerConfigured,
} from "@/lib/supabase/admin";
import { normalizeAppData } from "@/lib/store/storage";
import type { AppData } from "@/lib/types";

export async function GET() {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  const data = await loadAppDataRemote();
  if (!data) {
    return NextResponse.json(
      { error: "Failed to load app data" },
      { status: 500 },
    );
  }

  return NextResponse.json({ data });
}

export async function PUT(request: Request) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  try {
    const saved = await saveAppDataRemote(parsed);
    if (!saved) {
      return NextResponse.json({ error: "Failed to save" }, { status: 500 });
    }
    return NextResponse.json({
      data: saved,
      syncedAt: new Date().toISOString(),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to save";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}