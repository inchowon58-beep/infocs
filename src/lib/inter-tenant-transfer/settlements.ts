import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { TransferSettlementEntry } from "@/lib/types";

export async function loadTransferSettlementsForTenant(
  tenantId: string,
): Promise<TransferSettlementEntry[]> {
  const sb = getSupabaseAdmin();
  if (!sb) return [];

  const { data, error } = await sb
    .from("erp_transfer_settlements")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("executed_at", { ascending: false });

  if (error) {
    if (error.message.includes("does not exist")) return [];
    console.error("[transfer-settlements] load", error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    transferId: String(row.transfer_id),
    executedAt: String(row.executed_at),
    kind: row.kind === "surrender" ? "surrender" : "adoption",
    direction: row.direction === "in" ? "in" : "out",
    peerTenantId: String(row.peer_tenant_id),
    peerTenantName: String(row.peer_tenant_name ?? ""),
    entityLabel: String(row.entity_label ?? ""),
    revenueAmount: Number(row.revenue_amount) || 0,
    notes: String(row.notes ?? ""),
  }));
}

export async function deleteTransferSettlementsForTenant(
  tenantId: string,
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error("Supabase not configured");
  const { error } = await sb
    .from("erp_transfer_settlements")
    .delete()
    .eq("tenant_id", tenantId);
  if (error) {
    if (error.message.includes("does not exist")) return;
    throw new Error(`transfer settlement delete: ${error.message}`);
  }
}

export async function insertTransferSettlements(
  rows: TransferSettlementEntry[],
  tenantId: string,
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb || rows.length === 0) return;

  const payload = rows.map((r) => ({
    tenant_id: tenantId,
    id: r.id,
    transfer_id: r.transferId,
    executed_at: r.executedAt,
    kind: r.kind,
    direction: r.direction,
    peer_tenant_id: r.peerTenantId,
    peer_tenant_name: r.peerTenantName,
    entity_label: r.entityLabel,
    revenue_amount: r.revenueAmount,
    notes: r.notes,
  }));

  const { error } = await sb.from("erp_transfer_settlements").upsert(payload, {
    onConflict: "tenant_id,id",
  });
  if (error) {
    throw new Error(`transfer settlement save: ${error.message}`);
  }
}