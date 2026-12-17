export function formatCurrency(value: number): string {
  const n = Number.isFinite(value) ? Math.round(value) : 0;
  return `${n.toLocaleString("ko-KR")}원`;
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "0%";
  return `${value.toFixed(1)}%`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "-";
  return value.slice(0, 10);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function paymentMethodLabel(m: string | null): string {
  switch (m) {
    case "card":
      return "카드";
    case "cash":
      return "현금";
    case "transfer":
      return "계좌이체";
    case "cash_card":
      return "현금+카드";
    default:
      return "-";
  }
}

export function speciesLabel(s: "dog" | "cat"): string {
  return s === "dog" ? "강아지" : "고양이";
}