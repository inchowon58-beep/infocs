import type { TenantModules } from "@/lib/tenant/modules";

export type UserRole = "master" | "manager" | "employee";

/** 직원 계정 역할 (마스터는 로그인 계정만 해당) */
export type StaffRole = "employee" | "manager";

export type Species = "dog" | "cat";

/** 동물등록 칩 구분 (파양 접수) */
export type MicrochipKind = "external" | "internal" | "";

export type PaymentMethod = "card" | "cash" | "transfer" | "cash_card";

/** 분양 시 인도 방식 */
export type AdoptionSaleType = "delivery" | "visit";

export type WeekdayKey =
  | "mon"
  | "tue"
  | "wed"
  | "thu"
  | "fri"
  | "sat"
  | "sun";

export interface IntakeSupplier {
  id: string;
  name: string;
  address: string;
  phone: string;
  /** 경매 진행 요일 (복수 선택) */
  auctionDays: WeekdayKey[];
  notes: string;
}

/** @deprecated 카테고리별 categories 사용. 마이그레이션용만 유지 */
export type IncentiveType = "margin_percent" | "per_sale" | "tiered_revenue";

export type CategoryIncentiveMode =
  | "per_unit"
  | "margin_percent"
  | "revenue_percent";

export interface CategoryIncentiveRule {
  mode: CategoryIncentiveMode;
  value: number;
}

export type IncentiveCategoryKey =
  | "adoption"
  | "product"
  | "safeMedical"
  | "hotel"
  | "surrender";

export interface IncentiveConfig {
  /** 카테고리별 인센티브 방식·값 */
  categories?: Partial<
    Record<IncentiveCategoryKey, CategoryIncentiveRule>
  >;
  /** @deprecated — categories로 이전 */
  marginPercent?: number;
  amountPerSale?: number;
  tiers?: { minRevenue: number; percent: number }[];
  useRevenueForPercent?: boolean;
  adoptionIncentivePercent?: number;
  productIncentivePercent?: number;
  productIncentiveOnRevenuePercent?: number;
  safeMedicalIncentivePercent?: number;
}

export interface IncentivePolicySettings {
  adoptionOnMarginPercent: number;
  productOnMarginPercent: number;
  /** 용품 매출액 대비 인센티브 % */
  productOnRevenuePercent: number;
  safeMedicalOnAmountPercent: number;
}

export interface Employee {
  id: string;
  username: string;
  password: string;
  role: StaffRole;
  /** 일반 직원: 마스터가 부여. 매니저는 항상 편집 가능 */
  canWrite: boolean;
  name: string;
  title: string;
  phone: string;
  hireDate: string;
  /** 퇴사일 (YYYY-MM-DD). isActive 가 false 일 때 */
  leftDate: string | null;
  baseSalary: number;
  incentiveType: IncentiveType;
  incentiveConfig: IncentiveConfig;
  isActive: boolean;
}

export interface AdoptionRecord {
  id: string;
  species: Species;
  managementNo: string;
  breed: string;
  gender: string;
  /** 생일 (YYYY-MM-DD, 미상 시 빈 문자열) */
  birthDate: string;
  /** 출생·사육 농장명 */
  farmName: string;
  intakeDate: string;
  /** 등록된 입고처 id (선택 시 주소·연락처 자동) */
  supplierId: string | null;
  source: string;
  sourcePhone: string;
  sourceAddress: string;
  /** 장번호 */
  cageNo: string;
  color: string;
  kennelLocation: string;
  costAmount: number;
  saleAmount: number;
  /** 안심메디컬 판매액 */
  safeMedicalAmount: number;
  safeMedicalCost: number;
  /** 용품 판매액 / 원가 */
  productSalesAmount: number;
  productCost: number;
  /** 엑셀 상담자명 (담당 미연동 시 표시) */
  consultantName: string;
  saleDate: string | null;
  /** 배송 / 방문 (분양 완료 시) */
  saleType: AdoptionSaleType | null;
  sellerUsername: string | null;
  sellerPhone: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  paymentMethod: PaymentMethod | null;
  paymentCardAmount: number;
  paymentCashAmount: number;
  paymentTransferAmount: number;
  notes: string;
  aftercareRefund: boolean;
  aftercareRefundAmount: number;
  aftercareCompensation: boolean;
  aftercareCompensationNote: string;
  /** 라이브방송 경로 분양·판매 (프로모션 추가 인센) */
  liveBroadcastSale: boolean;
  /** 분양 시 동물등록번호 */
  animalRegNo: string;
}

export interface HotelRecord {
  id: string;
  checkIn: string;
  checkOut: string;
  petName: string;
  species: Species;
  breed: string;
  gender: string;
  weightKg: number | null;
  guardianName: string;
  guardianPhone: string;
  guardianAddress: string;
  roomNo: string;
  nightlyRate: number;
  extraCharges: number;
  totalAmount: number;
  staffUsername: string | null;
  paymentMethod: PaymentMethod | null;
  paymentCashAmount: number;
  paymentCardAmount: number;
  notes: string;
}

export interface SurrenderRecord {
  id: string;
  intakeDate: string;
  petName: string;
  species: Species;
  breed: string;
  gender: string;
  age: string;
  prevGuardianName: string;
  prevGuardianPhone: string;
  prevGuardianAddress: string;
  reason: string;
  healthStatus: string;
  managementFee: number;
  extraCost: number;
  staffUsername: string | null;
  status: string;
  notes: string;
  /** 동물등록번호 */
  animalRegNo: string;
  /** 외장칩 / 내장칩 */
  microchipKind: MicrochipKind;
}

export type ExpenseCategory =
  | "사료/간식"
  | "패드/용품"
  | "동물병원비"
  | "광고/마케팅비"
  | "임대료/관리비"
  | "공과금"
  | "기타";

export interface ExpenseRecord {
  id: string;
  expenseDate: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  paymentType: string;
  notes: string;
}

/** 매월 자동 반영되는 고정비 (임대료·통신비 등) */
export type PromotionKind = "live_broadcast" | "general";

export interface PromotionRecord {
  id: string;
  title: string;
  /** 배너 한 줄 요약 */
  bannerText: string;
  body: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  kind: PromotionKind;
  /** 라이브방송 판매 시 기존 인센 %에 더할 %p */
  extraIncentivePercent: number;
  /** 월간 방송 유지 보너스 (원) */
  monthlyBonusAmount: number;
  sortOrder: number;
}

export interface LiveBroadcastMonthlyBonus {
  id: string;
  promotionId: string;
  employeeUsername: string;
  year: number;
  month: number;
  amount: number;
  note: string;
}

export interface FixedExpenseRecord {
  id: string;
  category: ExpenseCategory;
  description: string;
  monthlyAmount: number;
  /** 이 날짜가 속한 달부터 매월 집계 */
  effectiveFrom: string;
  /** 종료일(선택), 해당 월까지 포함 */
  effectiveTo: string | null;
  isActive: boolean;
  notes: string;
}

/** 상담 전화 구분: 분양 / 파양 / 입양(파양견 등) */
export type PhoneInquiryCategory = "sales" | "surrender" | "rescue_adoption";

export interface SalesPhone {
  id: string;
  number: string;
  label: string;
  ownerUsername: string;
  isActive: boolean;
}

export interface PhoneCallDailyEntry {
  id: string;
  date: string;
  phoneId: string;
  category: PhoneInquiryCategory;
  callCount: number;
  registeredByUsername: string;
  updatedAt: string;
}

export interface PayrollAdjustment {
  id: string;
  employeeUsername: string;
  year: number;
  month: number;
  amount: number;
  note: string;
}

export interface TaxSettings {
  /** 부가가치세율 (과세 매출에 적용, 기본 10) */
  vatRate: number;
  purchaseVatDeductible: boolean;
  /** 법인세·종합소득세 등 간이 추정 세율 (기본 9) */
  corporateTaxRate: number;
  /** true: 분양가(개체) 면세 */
  adoptionPetSaleVatExempt: boolean;
  productSalesVatTaxable: boolean;
  safeMedicalVatTaxable: boolean;
  surrenderVatTaxable: boolean;
  hotelVatTaxable: boolean;
  incentivePolicy: IncentivePolicySettings;
}

export interface SessionUser {
  username: string;
  role: UserRole;
  name: string;
  /** 선택된 업체 ID (플랫폼 마스터가 업체 미선택 시 없음) */
  tenantId?: string;
  tenantName?: string;
  /** 전체 업체를 관리하는 INFOCS 플랫폼 계정 */
  isPlatformMaster?: boolean;
  /** 선택된 업체에서 켜진 운영 메뉴 (없으면 전체 허용) */
  tenantModules?: TenantModules;
}

export interface AuditChangeLine {
  field: string;
  before: string;
  after: string;
}

export type AuditAction = "data_change" | "restore";

export interface AuditLogEntry {
  id: string;
  createdAt: string;
  actorUsername: string;
  actorName: string;
  actorRole: UserRole;
  action: AuditAction;
  summary: string;
  changes: AuditChangeLine[];
  /** 변경 직전 전체 데이터 (복구용, 이력 제외) */
  snapshotBefore: Omit<AppData, "auditLogs">;
  /** 마스터 메모 (수정 가능) */
  masterNote: string;
}

export type ContractKind = "adoption" | "surrender" | "hotel";

export type ContractDocumentStatus = "draft" | "sent" | "signed" | "void";

/** 전자계약서 갑(사업자) 정보 */
export interface ContractVendorInfo {
  tradeName: string;
  representative: string;
  address: string;
  phone: string;
  registrationNo: string;
  /** 도장 이미지 — Supabase Storage 공개 URL (로컬 전용 시 data URL) */
  sealDataUrl: string | null;
}

export interface ContractTemplate {
  id: string;
  kind: ContractKind;
  title: string;
  /** {{고객명}} 등 치환 변수 포함 본문 */
  body: string;
  isActive: boolean;
  updatedAt: string;
}

export interface ContractDocument {
  id: string;
  templateId: string;
  kind: ContractKind;
  status: ContractDocumentStatus;
  title: string;
  bodyRendered: string;
  adoptionId: string | null;
  surrenderId: string | null;
  hotelId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  amountSummary: string;
  createdAt: string;
  createdByUsername: string;
  sentAt: string | null;
  signedAt: string | null;
  /** 고객·대면 서명 — Storage 공개 URL (제출 시에만 data URL 전송) */
  signatureDataUrl: string | null;
  /** 고객 서명 링크용 (추측 어려운 UUID) */
  signToken: string | null;
  /** 링크 만료 시각 (ISO). 없으면 만료 없음 */
  signTokenExpiresAt: string | null;
  notes: string;
}

/** 업체 간 이관 실행 시 해당 업체에 기록되는 매출 조정(±) */
export interface TransferSettlementEntry {
  id: string;
  transferId: string;
  executedAt: string;
  kind: "adoption" | "surrender";
  direction: "out" | "in";
  peerTenantId: string;
  peerTenantName: string;
  entityLabel: string;
  revenueAmount: number;
  notes: string;
}

export type InterTenantTransferKind = "adoption" | "surrender";

export type InterTenantTransferStatus =
  | "awaiting_approvals"
  | "ready"
  | "executed"
  | "rejected"
  | "cancelled";

export interface InterTenantTransfer {
  id: string;
  kind: InterTenantTransferKind;
  status: InterTenantTransferStatus;
  fromTenantId: string;
  toTenantId: string;
  fromTenantName?: string;
  toTenantName?: string;
  sourceRecordId: string;
  targetRecordId: string | null;
  receiverManagementNo: string | null;
  receiverCostAmount: number;
  senderRevenue: number;
  receiverRevenue: number;
  originalTotalCost: number | null;
  sourceSnapshot: AdoptionRecord | SurrenderRecord;
  notes: string;
  createdAt: string;
  createdByUsername: string;
  createdByName: string;
  fromApprovedAt: string | null;
  fromApprovedBy: string | null;
  toApprovedAt: string | null;
  toApprovedBy: string | null;
  executedAt: string | null;
  executedByUsername: string | null;
  executedByName: string | null;
  rejectedAt: string | null;
  rejectedBy: string | null;
  rejectReason: string | null;
}

export interface AppData {
  transferSettlements: TransferSettlementEntry[];
  employees: Employee[];
  intakeSuppliers: IntakeSupplier[];
  contractVendor: ContractVendorInfo;
  contractTemplates: ContractTemplate[];
  contractDocuments: ContractDocument[];
  adoptions: AdoptionRecord[];
  hotels: HotelRecord[];
  surrenders: SurrenderRecord[];
  expenses: ExpenseRecord[];
  fixedExpenses: FixedExpenseRecord[];
  promotions: PromotionRecord[];
  liveBroadcastMonthlyBonuses: LiveBroadcastMonthlyBonus[];
  adjustments: PayrollAdjustment[];
  settings: TaxSettings;
  auditLogs: AuditLogEntry[];
  salesPhones: SalesPhone[];
  phoneCallLogs: PhoneCallDailyEntry[];
}