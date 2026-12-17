import type { AdoptionRecord } from "./types";
import { formatCurrency } from "./format";

export function adoptionPaymentSplitTotal(
  record: Pick<
    AdoptionRecord,
    "paymentCardAmount" | "paymentCashAmount" | "paymentTransferAmount"
  >,
): number {
  return (
    (record.paymentCardAmount || 0) +
    (record.paymentCashAmount || 0) +
    (record.paymentTransferAmount || 0)
  );
}

/** 금액 입력 후 단일 결제수단 필드 동기화 */
export function syncAdoptionPaymentMethod(
  record: AdoptionRecord,
): AdoptionRecord {
  const card = record.paymentCardAmount || 0;
  const cash = record.paymentCashAmount || 0;
  const transfer = record.paymentTransferAmount || 0;
  const parts = [card, cash, transfer].filter((x) => x > 0);
  if (parts.length === 0) return record;
  if (parts.length === 1) {
    const method =
      card > 0 ? "card" : cash > 0 ? "cash" : ("transfer" as const);
    return { ...record, paymentMethod: method };
  }
  if (card > 0 && cash > 0 && transfer === 0) {
    return { ...record, paymentMethod: "cash_card" };
  }
  return { ...record, paymentMethod: record.paymentMethod };
}

export function formatAdoptionPayment(
  record: Pick<
    AdoptionRecord,
    | "paymentMethod"
    | "paymentCardAmount"
    | "paymentCashAmount"
    | "paymentTransferAmount"
  >,
): string {
  const card = record.paymentCardAmount || 0;
  const cash = record.paymentCashAmount || 0;
  const transfer = record.paymentTransferAmount || 0;
  const chunks: string[] = [];
  if (card > 0) chunks.push(`카드 ${formatCurrency(card)}`);
  if (cash > 0) chunks.push(`현금 ${formatCurrency(cash)}`);
  if (transfer > 0) chunks.push(`계좌 ${formatCurrency(transfer)}`);
  if (chunks.length > 0) return chunks.join(" + ");
  switch (record.paymentMethod) {
    case "card":
      return "카드";
    case "cash":
      return "현금";
    case "transfer":
      return "계좌이체";
    case "cash_card":
      return chunks.length > 0
        ? chunks.join(" + ")
        : "현금+카드";
    default:
      return "-";
  }
}