import { canAccessPlatformAdmin } from "@/lib/auth/tenant-guard";
import {
  executeInterTenantTransfer,
  transferReadyForExecute,
} from "@/lib/inter-tenant-transfer/execute";
import { isMasterOfTenant } from "@/lib/inter-tenant-transfer/auth";
import {
  getTransferById,
  insertTransfer,
  updateTransferApprovals,
} from "@/lib/inter-tenant-transfer/transfer-store";
import { loadFullAppDataForTenant } from "@/lib/store/entity-remote";
import { newId } from "@/lib/store/storage";
import {
  originalTotalCostForAdoption,
  receiverCostAmountForAdoptionTransfer,
  receiverRevenueFromSender,
} from "@/lib/inter-tenant-transfer/settlement-rules";
import { getTenantById } from "@/lib/tenant/registry";
import type {
  AdoptionRecord,
  InterTenantTransfer,
  InterTenantTransferKind,
  SessionUser,
  SurrenderRecord,
} from "@/lib/types";

export type CreateTransferInput = {
  kind: InterTenantTransferKind;
  fromTenantId: string;
  toTenantId: string;
  sourceRecordId: string;
  receiverManagementNo?: string;
  senderRevenue: number;
  notes?: string;
  executeImmediately?: boolean;
};

export async function createInterTenantTransfer(
  user: SessionUser,
  input: CreateTransferInput,
): Promise<InterTenantTransfer> {
  if (input.fromTenantId === input.toTenantId) {
    throw new Error("보내는 업체와 받는 업체가 같습니다.");
  }

  const isPlatform = canAccessPlatformAdmin(user);
  const fromOk =
    isPlatform ||
    (user.tenantId === input.fromTenantId &&
      (await isMasterOfTenant(user, input.fromTenantId)));
  const toOk =
    isPlatform ||
    (user.tenantId === input.toTenantId &&
      (await isMasterOfTenant(user, input.toTenantId)));

  if (!fromOk && !toOk) {
    throw new Error("이관 요청 권한이 없습니다. (업체 마스터 또는 INFOCS)");
  }

  const fromData = await loadFullAppDataForTenant(input.fromTenantId);
  if (!fromData) {
    throw new Error("보내는 업체 데이터를 불러오지 못했습니다.");
  }

  let snapshot: AdoptionRecord | SurrenderRecord;
  let originalTotalCost: number | null = null;

  if (input.kind === "adoption") {
    const source = fromData.adoptions.find((a) => a.id === input.sourceRecordId);
    if (!source) throw new Error("미분양 재고를 찾을 수 없습니다.");
    if (source.saleDate) {
      throw new Error("분양 완료 건은 이관할 수 없습니다.");
    }
    if (!input.receiverManagementNo?.trim()) {
      throw new Error("받는 업체의 새 관리번호를 입력해 주세요.");
    }
    snapshot = source;
    originalTotalCost = originalTotalCostForAdoption(source);
  } else {
    const source = fromData.surrenders.find(
      (s) => s.id === input.sourceRecordId,
    );
    if (!source) throw new Error("파양 건을 찾을 수 없습니다.");
    snapshot = source;
  }

  const now = new Date().toISOString();
  let fromApprovedAt: string | null = null;
  let fromApprovedBy: string | null = null;
  let toApprovedAt: string | null = null;
  let toApprovedBy: string | null = null;

  if (isPlatform && input.executeImmediately) {
    fromApprovedAt = now;
    fromApprovedBy = user.username;
    toApprovedAt = now;
    toApprovedBy = user.username;
  } else {
    if (await isMasterOfTenant(user, input.fromTenantId)) {
      fromApprovedAt = now;
      fromApprovedBy = user.username;
    }
    if (await isMasterOfTenant(user, input.toTenantId)) {
      toApprovedAt = now;
      toApprovedBy = user.username;
    }
  }

  const status =
    fromApprovedAt && toApprovedAt ? "ready" : "awaiting_approvals";

  const receiverRevenue = receiverRevenueFromSender(
    input.kind,
    input.senderRevenue,
  );
  const receiverCostAmount =
    input.kind === "adoption" && originalTotalCost != null
      ? receiverCostAmountForAdoptionTransfer(
          originalTotalCost,
          input.senderRevenue,
        )
      : 0;

  const transfer: InterTenantTransfer = {
    id: newId(),
    kind: input.kind,
    status,
    fromTenantId: input.fromTenantId,
    toTenantId: input.toTenantId,
    sourceRecordId: input.sourceRecordId,
    targetRecordId: null,
    receiverManagementNo: input.receiverManagementNo?.trim() ?? null,
    receiverCostAmount,
    senderRevenue: input.senderRevenue,
    receiverRevenue,
    originalTotalCost,
    sourceSnapshot: snapshot,
    notes: input.notes?.trim() ?? "",
    createdAt: now,
    createdByUsername: user.username,
    createdByName: user.name,
    fromApprovedAt,
    fromApprovedBy,
    toApprovedAt,
    toApprovedBy,
    executedAt: null,
    executedByUsername: null,
    executedByName: null,
    rejectedAt: null,
    rejectedBy: null,
    rejectReason: null,
  };

  const created = await insertTransfer(transfer);

  if (
    input.executeImmediately &&
    isPlatform &&
    transferReadyForExecute(created, true)
  ) {
    return executeInterTenantTransfer(created, {
      username: user.username,
      name: user.name,
    });
  }

  return created;
}

export async function approveTransferForTenant(
  user: SessionUser,
  transferId: string,
  tenantId: string,
): Promise<InterTenantTransfer> {
  const transfer = await getTransferById(transferId);
  if (!transfer) throw new Error("이관 건을 찾을 수 없습니다.");
  if (transfer.status !== "awaiting_approvals" && transfer.status !== "ready") {
    throw new Error("승인할 수 없는 상태입니다.");
  }
  if (!(await isMasterOfTenant(user, tenantId))) {
    throw new Error("해당 업체 마스터만 승인할 수 있습니다.");
  }
  if (tenantId !== transfer.fromTenantId && tenantId !== transfer.toTenantId) {
    throw new Error("관련 업체가 아닙니다.");
  }

  const now = new Date().toISOString();
  const patch: Parameters<typeof updateTransferApprovals>[1] = {};
  if (tenantId === transfer.fromTenantId) {
    patch.fromApprovedAt = now;
    patch.fromApprovedBy = user.username;
  } else {
    patch.toApprovedAt = now;
    patch.toApprovedBy = user.username;
  }

  const updated = await updateTransferApprovals(transferId, patch);
  if (!updated) throw new Error("승인 저장 실패");
  return updated;
}