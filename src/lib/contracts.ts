import { adoptionPaymentSplitTotal, formatAdoptionPayment } from "@/lib/adoption-payment";
import { adoptionSaleTypeLabel } from "@/lib/intake-suppliers";
import { calcAdoptionDealEconomics } from "@/lib/adoption-economics";
import { calcHotelNights } from "@/lib/calculations";
import { formatCurrency, formatDate } from "@/lib/format";
import type {
  AdoptionRecord,
  AppData,
  ContractDocument,
  ContractKind,
  ContractTemplate,
  HotelRecord,
  SurrenderRecord,
} from "@/lib/types";

const VARS = [
  "고객명",
  "고객연락처",
  "고객주소",
  "관리번호",
  "품종",
  "성별",
  "생일",
  "농장이름",
  "분양일",
  "분양형태",
  "금액요약",
  "결제요약",
  "반려동물명",
  "접수일",
  "입실일",
  "퇴실일",
  "숙박요약",
  "작성일",
] as const;

/** 양식 편집·미리보기용 예시 치환값 */
export const SAMPLE_CONTRACT_VALUES: Record<string, string> = {
  고객명: "홍길동",
  고객연락처: "010-1234-5678",
  고객주소: "서울특별시 ○○구 ○○로 00",
  관리번호: "D-2026-001",
  품종: "포메라니안",
  성별: "남",
  생일: "2025년 6월 1일",
  농장이름: "○○농장",
  분양일: "2026년 12월 17일",
  분양형태: "방문 분양",
  금액요약: "₩1,500,000",
  결제요약: "카드 ₩1,500,000",
  반려동물명: "초코",
  접수일: "2026년 12월 17일",
  입실일: "2026년 12월 17일",
  퇴실일: "2026년 12월 19일",
  숙박요약: "2박 · 1박 ₩50,000 (기타 ₩0)",
  작성일: "2026년 12월 17일",
};

export function previewTemplateBody(templateBody: string): string {
  return renderContractBody(templateBody, SAMPLE_CONTRACT_VALUES);
}

export function renderContractBody(
  templateBody: string,
  values: Record<string, string>,
): string {
  let out = templateBody;
  for (const key of VARS) {
    out = out.split(`{{${key}}}`).join(values[key] ?? "");
  }
  return out;
}

export type AdoptionContractCustomer = {
  name: string;
  phone: string;
  address: string;
};

export function buildAdoptionContractValues(
  data: AppData,
  record: AdoptionRecord,
  customer?: AdoptionContractCustomer,
): Record<string, string> {
  const econ = calcAdoptionDealEconomics(record, data);
  const today = new Date().toISOString().slice(0, 10);
  const name = customer?.name?.trim() || record.customerName || "";
  const phone = customer?.phone?.trim() || record.customerPhone || "";
  const address = customer?.address?.trim() || record.customerAddress || "";
  return {
    고객명: name,
    고객연락처: phone,
    고객주소: address,
    관리번호: record.managementNo || "",
    품종: record.breed || "",
    성별: record.gender || "",
    생일: record.birthDate ? formatDate(record.birthDate) : "",
    농장이름: record.farmName || "",
    분양일: record.saleDate
      ? formatDate(record.saleDate)
      : formatDate(today),
    분양형태: record.saleType
      ? adoptionSaleTypeLabel(record.saleType)
      : "—",
    금액요약: record.saleDate
      ? `총판매 ${formatCurrency(econ.totalSales)} (분양가 ${formatCurrency(record.saleAmount)})`
      : `분양가 ${formatCurrency(record.saleAmount)} (예상)`,
    결제요약:
      adoptionPaymentSplitTotal(record) > 0
        ? formatAdoptionPayment(record)
        : "-",
    반려동물명: "",
    접수일: "",
    입실일: "",
    퇴실일: "",
    숙박요약: "",
    작성일: formatDate(new Date().toISOString().slice(0, 10)),
  };
}

export function buildSurrenderContractValues(
  record: SurrenderRecord,
): Record<string, string> {
  return {
    고객명: record.prevGuardianName || "",
    고객연락처: record.prevGuardianPhone || "",
    고객주소: record.prevGuardianAddress || "",
    관리번호: "",
    품종: record.breed || "",
    성별: record.gender || "",
    분양일: "",
    분양형태: "",
    금액요약: formatCurrency(record.managementFee),
    결제요약: "",
    반려동물명: record.petName || "",
    접수일: formatDate(record.intakeDate),
    입실일: "",
    퇴실일: "",
    숙박요약: "",
    작성일: formatDate(new Date().toISOString().slice(0, 10)),
  };
}

export function contractStatusLabel(
  status: ContractDocument["status"],
): string {
  switch (status) {
    case "draft":
      return "작성중";
    case "sent":
      return "발송·대기";
    case "signed":
      return "서명완료";
    case "void":
      return "취소";
    default:
      return status;
  }
}

export function buildHotelContractValues(
  record: HotelRecord,
): Record<string, string> {
  const nights = calcHotelNights(record.checkIn, record.checkOut);
  const nightly = record.nightlyRate || 0;
  return {
    고객명: record.guardianName || "",
    고객연락처: record.guardianPhone || "",
    고객주소: record.guardianAddress || "",
    관리번호: "",
    품종: record.breed || "",
    성별: record.gender || "",
    분양일: "",
    분양형태: "",
    금액요약: formatCurrency(record.totalAmount),
    결제요약: "",
    반려동물명: record.petName || "",
    접수일: "",
    입실일: formatDate(record.checkIn),
    퇴실일: formatDate(record.checkOut),
    숙박요약: `${nights}박 · 1박 ${formatCurrency(nightly)} (기타 ${formatCurrency(record.extraCharges)})`,
    작성일: formatDate(new Date().toISOString().slice(0, 10)),
  };
}

export function kindLabel(kind: ContractKind): string {
  if (kind === "surrender") return "파양";
  if (kind === "hotel") return "호텔";
  return "분양";
}

export function createDocumentFromTemplate(
  template: ContractTemplate,
  values: Record<string, string>,
  meta: {
    adoptionId: string | null;
    surrenderId: string | null;
    hotelId: string | null;
    createdByUsername: string;
    title?: string;
  },
  id: string,
  signToken: string,
): ContractDocument {
  const bodyRendered = renderContractBody(template.body, values);
  const now = new Date().toISOString();
  return {
    id,
    templateId: template.id,
    kind: template.kind,
    status: "draft",
    title: meta.title ?? template.title,
    bodyRendered,
    adoptionId: meta.adoptionId,
    surrenderId: meta.surrenderId,
    hotelId: meta.hotelId,
    customerName: values.고객명 ?? "",
    customerPhone: values.고객연락처 ?? "",
    customerAddress: values.고객주소 ?? "",
    amountSummary: values.금액요약 ?? "",
    createdAt: now,
    createdByUsername: meta.createdByUsername,
    sentAt: null,
    signedAt: null,
    signatureDataUrl: null,
    signToken,
    signTokenExpiresAt: null,
    notes: "",
  };
}