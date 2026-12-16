export type UserRole = "master" | "employee";

export type Species = "dog" | "cat";

export type PaymentMethod = "card" | "cash" | "transfer";

export type IncentiveType = "margin_percent" | "per_sale" | "tiered_revenue";

export interface TieredRate {
  minRevenue: number;
  percent: number;
}

export interface IncentiveConfig {
  /** margin_percent */
  marginPercent?: number;
  /** per_sale */
  amountPerSale?: number;
  /** tiered_revenue */
  tiers?: TieredRate[];
  /** optional: use revenue instead of margin for percent mode */
  useRevenueForPercent?: boolean;
  /** 분양 마진 대비 인센티브 % (미설정 시 전역 정책) */
  adoptionIncentivePercent?: number;
  /** 용품 마진 대비 인센티브 % */
  productIncentivePercent?: number;
  /** 안심메디컬 금액 대비 인센티브 % */
  safeMedicalIncentivePercent?: number;
}

export interface IncentivePolicySettings {
  adoptionOnMarginPercent: number;
  productOnMarginPercent: number;
  safeMedicalOnAmountPercent: number;
}

export interface Employee {
  id: string;
  username: string;
  password: string;
  role: UserRole;
  name: string;
  title: string;
  phone: string;
  hireDate: string;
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
  intakeDate: string;
  source: string;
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
  sellerUsername: string | null;
  sellerPhone: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  paymentMethod: PaymentMethod | null;
  notes: string;
  aftercareRefund: boolean;
  aftercareRefundAmount: number;
  aftercareCompensation: boolean;
  aftercareCompensationNote: string;
  /** 라이브방송 경로 분양·판매 (프로모션 추가 인센) */
  liveBroadcastSale: boolean;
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

export interface PayrollAdjustment {
  id: string;
  employeeUsername: string;
  year: number;
  month: number;
  amount: number;
  note: string;
}

export interface TaxSettings {
  vatRate: number;
  purchaseVatDeductible: boolean;
  corporateTaxRate: number;
  incentivePolicy: IncentivePolicySettings;
}

export interface SessionUser {
  username: string;
  role: UserRole;
  name: string;
}

export interface AppData {
  employees: Employee[];
  adoptions: AdoptionRecord[];
  hotels: HotelRecord[];
  surrenders: SurrenderRecord[];
  expenses: ExpenseRecord[];
  fixedExpenses: FixedExpenseRecord[];
  promotions: PromotionRecord[];
  liveBroadcastMonthlyBonuses: LiveBroadcastMonthlyBonus[];
  adjustments: PayrollAdjustment[];
  settings: TaxSettings;
}