import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import { isMasterOfTenant } from "@/lib/inter-tenant-transfer/auth";
import { loadFullAppDataForTenant } from "@/lib/store/entity-remote";
import { petTotalAcquisitionCostForRecord } from "@/lib/pet-stock-cost";
import { isSupabaseServerConfigured } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const url = new URL(request.url);
  const fromTenantId = url.searchParams.get("fromTenantId")?.trim();
  const kind = url.searchParams.get("kind") ?? "adoption";

  if (!fromTenantId) {
    return NextResponse.json({ error: "fromTenantId required" }, { status: 400 });
  }

  const allowed =
    canAccessPlatformAdmin(user) ||
    (user.tenantId === fromTenantId &&
      (await isMasterOfTenant(user, fromTenantId)));
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const data = await loadFullAppDataForTenant(fromTenantId);
  if (!data) {
    return NextResponse.json({ error: "Failed to load" }, { status: 500 });
  }

  if (kind === "surrender") {
    const items = data.surrenders.map((s) => ({
      id: s.id,
      label: `${s.petName || s.breed} · ${s.intakeDate}`,
      breed: s.breed,
      species: s.species,
    }));
    return NextResponse.json({ items });
  }

  const items = data.adoptions
    .filter((a) => !a.saleDate)
    .map((a) => ({
      id: a.id,
      label: `${a.managementNo} · ${a.breed} (${a.species === "dog" ? "강아지" : "고양이"})`,
      managementNo: a.managementNo,
      breed: a.breed,
      species: a.species,
      totalCost: petTotalAcquisitionCostForRecord(a),
      costAmount: a.costAmount,
    }));

  return NextResponse.json({ items });
}