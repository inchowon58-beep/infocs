import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  AdoptionRecord,
  InterTenantTransfer,
  InterTenantTransferStatus,
  SurrenderRecord,
} from "@/lib/types";

type TransferRow = Record<string, unknown>;

export function mapTransferRow(
  row: TransferRow,
  names?: { from?: string; to?: string },
): InterTenantTransfer {
  return {
    id: String(row.id),
    kind: row.kind === "surrender" ? "surrender" : "adoption",
    status: String(row.status) as InterTenantTransferStatus,
    fromTenantId: String(row.from_tenant_id),
    toTenantId: String(row.to_tenant_id),
    fromTenantName: names?.from,
    toTenantName: names?.to,
    sourceRecordId: String(row.source_record_id),
    targetRecordId: row.target_record_id
      ? String(row.target_record_id)
      : null,
    receiverManagementNo: row.receiver_management_no
      ? String(row.receiver_management_no)
      : null,
    receiverCostAmount: Number(row.receiver_cost_amount) || 0,
    senderRevenue: Number(row.sender_revenue) || 0,
    receiverRevenue: Number(row.receiver_revenue) || 0,
    originalTotalCost:
      row.original_total_cost != null
        ? Number(row.original_total_cost)
        : null,
    sourceSnapshot: row.source_snapshot as AdoptionRecord | SurrenderRecord,
    notes: String(row.notes ?? ""),
    createdAt: String(row.created_at),
    createdByUsername: String(row.created_by_username),
    createdByName: String(row.created_by_name),
    fromApprovedAt: row.from_approved_at
      ? String(row.from_approved_at)
      : null,
    fromApprovedBy: row.from_approved_by
      ? String(row.from_approved_by)
      : null,
    toApprovedAt: row.to_approved_at ? String(row.to_approved_at) : null,
    toApprovedBy: row.to_approved_by ? String(row.to_approved_by) : null,
    executedAt: row.executed_at ? String(row.executed_at) : null,
    executedByUsername: row.executed_by_username
      ? String(row.executed_by_username)
      : null,
    executedByName: row.executed_by_name ? String(row.executed_by_name) : null,
    rejectedAt: row.rejected_at ? String(row.rejected_at) : null,
    rejectedBy: row.rejected_by ? String(row.rejected_by) : null,
    rejectReason: row.reject_reason ? String(row.reject_reason) : null,
  };
}

function computeStatus(
  fromApproved: boolean,
  toApproved: boolean,
  current: string,
): InterTenantTransferStatus {
  if (current === "executed" || current === "rejected" || current === "cancelled") {
    return current as InterTenantTransferStatus;
  }
  if (fromApproved && toApproved) return "ready";
  return "awaiting_approvals";
}

export async function getTransferById(
  id: string,
): Promise<InterTenantTransfer | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const { data, error } = await sb
    .from("erp_inter_tenant_transfers")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return mapTransferRow(data as TransferRow);
}

export async function listTransfers(filter: {
  tenantId?: string;
  status?: string;
  limit?: number;
}): Promise<InterTenantTransfer[]> {
  const sb = getSupabaseAdmin();
  if (!sb) return [];

  let query = sb
    .from("erp_inter_tenant_transfers")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(filter.limit ?? 100);

  if (filter.tenantId) {
    query = query.or(
      `from_tenant_id.eq.${filter.tenantId},to_tenant_id.eq.${filter.tenantId}`,
    );
  }
  if (filter.status) {
    query = query.eq("status", filter.status);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[transfers] list", error.message);
    return [];
  }
  return (data ?? []).map((row) => mapTransferRow(row as TransferRow));
}

export async function insertTransfer(
  row: Omit<InterTenantTransfer, "fromTenantName" | "toTenantName">,
): Promise<InterTenantTransfer> {
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error("Supabase not configured");

  const { error } = await sb.from("erp_inter_tenant_transfers").insert({
    id: row.id,
    kind: row.kind,
    status: row.status,
    from_tenant_id: row.fromTenantId,
    to_tenant_id: row.toTenantId,
    source_record_id: row.sourceRecordId,
    target_record_id: row.targetRecordId,
    receiver_management_no: row.receiverManagementNo,
    receiver_cost_amount: row.receiverCostAmount,
    sender_revenue: row.senderRevenue,
    receiver_revenue: row.receiverRevenue,
    original_total_cost: row.originalTotalCost,
    source_snapshot: row.sourceSnapshot,
    notes: row.notes,
    created_by_username: row.createdByUsername,
    created_by_name: row.createdByName,
    from_approved_at: row.fromApprovedAt,
    from_approved_by: row.fromApprovedBy,
    to_approved_at: row.toApprovedAt,
    to_approved_by: row.toApprovedBy,
    executed_at: row.executedAt,
    executed_by_username: row.executedByUsername,
    executed_by_name: row.executedByName,
  });

  if (error) throw new Error(error.message);
  const saved = await getTransferById(row.id);
  if (!saved) throw new Error("Failed to load created transfer");
  return saved;
}

export async function updateTransferApprovals(
  id: string,
  patch: {
    fromApprovedAt?: string | null;
    fromApprovedBy?: string | null;
    toApprovedAt?: string | null;
    toApprovedBy?: string | null;
    status?: InterTenantTransferStatus;
  },
): Promise<InterTenantTransfer | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const current = await getTransferById(id);
  if (!current) return null;

  const fromApproved = Boolean(
    patch.fromApprovedAt ?? current.fromApprovedAt,
  );
  const toApproved = Boolean(patch.toApprovedAt ?? current.toApprovedAt);
  const status =
    patch.status ??
    computeStatus(fromApproved, toApproved, current.status);

  const { error } = await sb
    .from("erp_inter_tenant_transfers")
    .update({
      from_approved_at: patch.fromApprovedAt ?? current.fromApprovedAt,
      from_approved_by: patch.fromApprovedBy ?? current.fromApprovedBy,
      to_approved_at: patch.toApprovedAt ?? current.toApprovedAt,
      to_approved_by: patch.toApprovedBy ?? current.toApprovedBy,
      status,
    })
    .eq("id", id);

  if (error) throw new Error(error.message);
  return getTransferById(id);
}

export async function markTransferExecuted(
  id: string,
  patch: {
    targetRecordId: string;
    executedAt: string;
    executedByUsername: string;
    executedByName: string;
  },
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error("Supabase not configured");
  const { error } = await sb
    .from("erp_inter_tenant_transfers")
    .update({
      status: "executed",
      target_record_id: patch.targetRecordId,
      executed_at: patch.executedAt,
      executed_by_username: patch.executedByUsername,
      executed_by_name: patch.executedByName,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function markTransferRejected(
  id: string,
  by: string,
  reason: string,
): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error("Supabase not configured");
  const { error } = await sb
    .from("erp_inter_tenant_transfers")
    .update({
      status: "rejected",
      rejected_at: new Date().toISOString(),
      rejected_by: by,
      reject_reason: reason,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}