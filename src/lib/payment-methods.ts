import { formatCurrency, paymentMethodLabel } from "@/lib/format";
import type { AdoptionRecord, HotelRecord, PaymentMethod } from "@/lib/types";

export const PAYMENT_METHOD_OPTIONS: {
  value: PaymentMethod;
  label: string;
}[] = [
  { value: "card", label: "카드" },
  { value: "cash", label: "현금" },
  { value: "transfer", label: "계좌이체" },
  { value: "cash_card", label: "현금+카드" },
];

/** 현금+카드: 현금 입력 후 카드 = 총액 − 현금 */
export function splitCashCard(
  total: number,
  cashAmount: number,
): { cash: number; card: number } {
  const totalSafe = Math.max(0, total);
  const cash = Math.min(Math.max(0, cashAmount), totalSafe);
  return { cash, card: totalSafe - cash };
}

export function applyAdoptionCashCard(
  record: AdoptionRecord,
  totalSales: number,
): AdoptionRecord {
  if (record.paymentMethod !== "cash_card") return record;
  const { cash, card } = splitCashCard(totalSales, record.paymentCashAmount);
  return {
    ...record,
    paymentCashAmount: cash,
    paymentCardAmount: card,
    paymentTransferAmount: 0,
    paymentMethod: "cash_card",
  };
}

export function applyAdoptionPaymentByMethod(
  record: AdoptionRecord,
  totalSales: number,
): AdoptionRecord {
  const total = Math.max(0, totalSales);
  switch (record.paymentMethod) {
    case "cash_card":
      return applyAdoptionCashCard(record, total);
    case "card":
      return {
        ...record,
        paymentCardAmount: total,
        paymentCashAmount: 0,
        paymentTransferAmount: 0,
      };
    case "cash":
      return {
        ...record,
        paymentCashAmount: total,
        paymentCardAmount: 0,
        paymentTransferAmount: 0,
      };
    case "transfer":
      return {
        ...record,
        paymentTransferAmount: total,
        paymentCardAmount: 0,
        paymentCashAmount: 0,
      };
    default:
      return record;
  }
}

export function applyHotelCashCard(
  record: HotelRecord,
): HotelRecord {
  if (record.paymentMethod !== "cash_card") {
    return {
      ...record,
      paymentCashAmount: 0,
      paymentCardAmount: 0,
    };
  }
  const { cash, card } = splitCashCard(
    record.totalAmount,
    record.paymentCashAmount,
  );
  return {
    ...record,
    paymentCashAmount: cash,
    paymentCardAmount: card,
  };
}

export function formatHotelPayment(
  record: Pick<
    HotelRecord,
    "paymentMethod" | "paymentCashAmount" | "paymentCardAmount" | "totalAmount"
  >,
): string {
  if (record.paymentMethod === "cash_card") {
    const cash = record.paymentCashAmount || 0;
    const card = record.paymentCardAmount || 0;
    if (cash > 0 || card > 0) {
      return `현금 ${formatCurrency(cash)} + 카드 ${formatCurrency(card)}`;
    }
  }
  return paymentMethodLabel(record.paymentMethod ?? null);
}