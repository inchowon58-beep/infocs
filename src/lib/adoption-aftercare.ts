import type { AdoptionRecord } from "./types";

export function adoptionAftercareActive(record: AdoptionRecord): boolean {
  return record.aftercareRefund || record.aftercareCompensation;
}

export function aftercareRowClass(record: AdoptionRecord): string {
  const refund = record.aftercareRefund;
  const comp = record.aftercareCompensation;
  if (refund && comp) {
    return "bg-rose-50/95 [&:hover]:bg-rose-100/95 border-l-4 border-l-rose-400";
  }
  if (refund) {
    return "bg-amber-50/95 [&:hover]:bg-amber-100/95 border-l-4 border-l-amber-500";
  }
  if (comp) {
    return "bg-orange-50/95 [&:hover]:bg-orange-100/95 border-l-4 border-l-orange-400";
  }
  return "";
}

export function aftercareSummary(record: AdoptionRecord): string {
  const parts: string[] = [];
  if (record.aftercareRefund) {
    parts.push(
      record.aftercareRefundAmount > 0
        ? `환불 ${record.aftercareRefundAmount.toLocaleString("ko-KR")}원`
        : "환불",
    );
  }
  if (record.aftercareCompensation) {
    parts.push(
      record.aftercareCompensationNote.trim()
        ? `보상: ${record.aftercareCompensationNote.trim()}`
        : "보상",
    );
  }
  return parts.join(" · ");
}