import {
  loadFullAppDataForTenant,
  persistAppDataForTenant,
} from "@/lib/store/entity-remote";
import { newId } from "@/lib/store/storage";
import {
  normalizeAdoption,
  normalizeSurrender,
} from "@/lib/store/normalize-records";
import { getTenantById } from "@/lib/tenant/registry";
import {
  originalTotalCostForAdoption,
  receiverCostAmountForAdoptionTransfer,
  receiverRevenueFromSender,
  receiverTotalAcquisitionTarget,
} from "@/lib/inter-tenant-transfer/settlement-rules";
import { insertTransferSettlements } from "@/lib/inter-tenant-transfer/settlements";
import { markTransferExecuted } from "@/lib/inter-tenant-transfer/transfer-store";
import type {
  AdoptionRecord,
  AppData,
  InterTenantTransfer,
  SurrenderRecord,
  TransferSettlementEntry,
} from "@/lib/types";

function clearedAdoptionForInbound(
  source: AdoptionRecord,
  opts: {
    newId: string;
    managementNo: string;
    costAmount: number;
    transferNote: string;
  },
): AdoptionRecord {
  return normalizeAdoption({
    ...source,
    id: opts.newId,
    managementNo: opts.managementNo,
    costAmount: opts.costAmount,
    saleDate: null,
    saleAmount: 0,
    saleType: null,
    sellerUsername: null,
    sellerPhone: "",
    customerName: "",
    customerPhone: "",
    customerAddress: "",
    paymentMethod: null,
    paymentCardAmount: 0,
    paymentCashAmount: 0,
    paymentTransferAmount: 0,
    consultantName: "",
    safeMedicalAmount: 0,
    safeMedicalCost: 0,
    productSalesAmount: 0,
    productCost: 0,
    aftercareRefund: false,
    aftercareRefundAmount: 0,
    aftercareCompensation: false,
    aftercareCompensationNote: "",
    liveBroadcastSale: false,
    notes: [opts.transferNote, source.notes].filter(Boolean).join("\n"),
  });
}

function clearedSurrenderForInbound(
  source: SurrenderRecord,
  opts: { newId: string; transferNote: string },
): SurrenderRecord {
  return normalizeSurrender({
    ...source,
    id: opts.newId,
    notes: [opts.transferNote, source.notes].filter(Boolean).join("\n"),
  });
}

function buildTransferNote(
  transfer: InterTenantTransfer,
  fromName: string,
  toName: string,
  originalTotal: number | null,
  oldLabel: string,
): string {
  const lines = [
    `[타업체이관 ${transfer.id.slice(0, 8)}]`,
    `${fromName} → ${toName}`,
    `이전 식별: ${oldLabel}`,
  ];
  if (originalTotal != null) {
    lines.push(`이관 전 총원가: ${originalTotal.toLocaleString("ko-KR")}원`);
  }
  if (originalTotal != null) {
    const targetTotal = receiverTotalAcquisitionTarget(
      originalTotal,
      transfer.senderRevenue,
    );
    lines.push(
      `받는 쪽 매입 총원가(자동): ${targetTotal.toLocaleString("ko-KR")}원 (이관 전 총원가 + 보내는 정산)`,
    );
    lines.push(
      `입고금액 역산: ${transfer.receiverCostAmount.toLocaleString("ko-KR")}원`,
    );
  }
  lines.push(
    `보내는 쪽 이관매출: ${transfer.senderRevenue.toLocaleString("ko-KR")}원`,
  );
  if (transfer.kind === "surrender") {
    lines.push(
      `받는 쪽 파양 이관매출(자동): ${transfer.receiverRevenue.toLocaleString("ko-KR")}원`,
    );
  }
  if (transfer.notes.trim()) {
    lines.push(`메모: ${transfer.notes.trim()}`);
  }
  return lines.join("\n");
}

async function syncTenantAdoptions(
  tenantId: string,
  prev: AppData,
  nextAdoptions: AdoptionRecord[],
): Promise<void> {
  const next: AppData = { ...prev, adoptions: nextAdoptions };
  await persistAppDataForTenant(tenantId, next, prev);
}

async function syncTenantSurrenders(
  tenantId: string,
  prev: AppData,
  nextSurrenders: SurrenderRecord[],
): Promise<void> {
  const next: AppData = { ...prev, surrenders: nextSurrenders };
  await persistAppDataForTenant(tenantId, next, prev);
}

export async function executeInterTenantTransfer(
  transfer: InterTenantTransfer,
  actor: { username: string; name: string },
): Promise<InterTenantTransfer> {
  if (
    transfer.status !== "ready" &&
    transfer.status !== "awaiting_approvals"
  ) {
    throw new Error("이관을 실행할 수 없는 상태입니다.");
  }
  if (
    transfer.status === "awaiting_approvals" &&
    (!transfer.fromApprovedAt || !transfer.toApprovedAt)
  ) {
    throw new Error("양쪽 업체 승인이 필요합니다.");
  }

  const fromTenant = await getTenantById(transfer.fromTenantId);
  const toTenant = await getTenantById(transfer.toTenantId);
  if (!fromTenant || !toTenant) {
    throw new Error("업체 정보를 찾을 수 없습니다.");
  }

  const fromData = await loadFullAppDataForTenant(transfer.fromTenantId);
  const toData = await loadFullAppDataForTenant(transfer.toTenantId);
  if (!fromData || !toData) {
    throw new Error("업체 데이터를 불러오지 못했습니다.");
  }

  const executedAt = new Date().toISOString();
  const newRecordId = newId();
  let entityLabel = "";
  let targetRecordId = newRecordId;

  if (transfer.kind === "adoption") {
    const source = fromData.adoptions.find(
      (a) => a.id === transfer.sourceRecordId,
    );
    if (!source) {
      throw new Error("보내는 업체에서 해당 재고를 찾을 수 없습니다.");
    }
    if (source.saleDate) {
      throw new Error("분양 완료된 개체는 이관할 수 없습니다.");
    }
    if (!transfer.receiverManagementNo?.trim()) {
      throw new Error("받는 업체 관리번호가 필요합니다.");
    }

    const originalTotal =
      transfer.originalTotalCost ?? originalTotalCostForAdoption(source);
    const costAmount = receiverCostAmountForAdoptionTransfer(
      originalTotal,
      transfer.senderRevenue,
    );
    entityLabel = source.managementNo || source.breed;

    const transferNote = buildTransferNote(
      {
        ...transfer,
        receiverCostAmount: costAmount,
        receiverRevenue: receiverRevenueFromSender(
          transfer.kind,
          transfer.senderRevenue,
        ),
      },
      fromTenant.name,
      toTenant.name,
      originalTotal,
      source.managementNo,
    );

    const inbound = clearedAdoptionForInbound(source, {
      newId: newRecordId,
      managementNo: transfer.receiverManagementNo.trim(),
      costAmount,
      transferNote,
    });

    const fromNext = fromData.adoptions.filter(
      (a) => a.id !== transfer.sourceRecordId,
    );
    const toNext = [...toData.adoptions, inbound];

    await syncTenantAdoptions(transfer.fromTenantId, fromData, fromNext);
    await syncTenantAdoptions(transfer.toTenantId, toData, toNext);
  } else {
    const source = fromData.surrenders.find(
      (s) => s.id === transfer.sourceRecordId,
    );
    if (!source) {
      throw new Error("보내는 업체에서 해당 파양 건을 찾을 수 없습니다.");
    }
    entityLabel = source.petName || source.breed;

    const transferNote = buildTransferNote(
      transfer,
      fromTenant.name,
      toTenant.name,
      null,
      source.petName,
    );

    const inbound = clearedSurrenderForInbound(source, {
      newId: newRecordId,
      transferNote,
    });

    const fromNext = fromData.surrenders.filter(
      (s) => s.id !== transfer.sourceRecordId,
    );
    const toNext = [...toData.surrenders, inbound];

    await syncTenantSurrenders(transfer.fromTenantId, fromData, fromNext);
    await syncTenantSurrenders(transfer.toTenantId, toData, toNext);
  }

  const receiverRevenue = receiverRevenueFromSender(
    transfer.kind,
    transfer.senderRevenue,
  );

  const senderSettlement: TransferSettlementEntry = {
    id: newId(),
    transferId: transfer.id,
    executedAt,
    kind: transfer.kind,
    direction: "out",
    peerTenantId: transfer.toTenantId,
    peerTenantName: toTenant.name,
    entityLabel,
    revenueAmount: transfer.senderRevenue,
    notes: transfer.notes,
  };

  await insertTransferSettlements([senderSettlement], transfer.fromTenantId);

  if (receiverRevenue !== 0) {
    const receiverSettlement: TransferSettlementEntry = {
      id: newId(),
      transferId: transfer.id,
      executedAt,
      kind: transfer.kind,
      direction: "in",
      peerTenantId: transfer.fromTenantId,
      peerTenantName: fromTenant.name,
      entityLabel,
      revenueAmount: receiverRevenue,
      notes: transfer.notes,
    };
    await insertTransferSettlements(
      [receiverSettlement],
      transfer.toTenantId,
    );
  }

  await markTransferExecuted(transfer.id, {
    targetRecordId,
    executedAt,
    executedByUsername: actor.username,
    executedByName: actor.name,
  });

  const updated = { ...transfer, status: "executed" as const, executedAt };
  return updated;
}

/** 플랫폼 직권: 승인 없이 실행할 때 상태를 ready로 간주 */
export function transferReadyForExecute(
  transfer: InterTenantTransfer,
  infocsBypass: boolean,
): boolean {
  if (transfer.status === "executed" || transfer.status === "rejected") {
    return false;
  }
  if (infocsBypass) return true;
  return (
    transfer.status === "ready" ||
    (Boolean(transfer.fromApprovedAt) && Boolean(transfer.toApprovedAt))
  );
}