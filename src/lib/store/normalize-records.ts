import { defaultIncentivePolicy } from "@/lib/adoption-economics";
import { ensureCategoryRules } from "@/lib/incentive-rules";
import { defaultVatScope } from "@/lib/tax-vat";
import {
  defaultPromotions,
  migratePromotionsIfNeeded,
} from "@/lib/default-promotions";
import { normalizeMicrochipKind } from "@/lib/microchip";
import { normalizeSurrenderStatus } from "@/lib/surrender-status";
import {
  ensureContractTemplates,
  mergeDefaultContractTemplates,
} from "@/lib/default-contract-templates";
import { normalizeContractVendor } from "@/lib/contract-vendor";
import { ensurePhoneCallData } from "@/lib/phone-call-seed";
import { normalizeStaffRole } from "@/lib/permissions";
import type {
  AdoptionRecord,
  AppData,
  Employee,
  ExpenseRecord,
  HotelRecord,
  IntakeSupplier,
  FixedExpenseRecord,
  LiveBroadcastMonthlyBonus,
  PhoneCallDailyEntry,
  PhoneInquiryCategory,
  PromotionRecord,
  SalesPhone,
  ContractDocument,
  ContractDocumentStatus,
  ContractKind,
  ContractTemplate,
  SurrenderRecord,
  TaxSettings,
  TransferSettlementEntry,
} from "@/lib/types";

const CONTRACT_STATUSES: ContractDocumentStatus[] = [
  "draft",
  "sent",
  "signed",
  "void",
];

function normalizeContractKind(kind: unknown): ContractKind {
  if (kind === "surrender") return "surrender";
  if (kind === "hotel") return "hotel";
  return "adoption";
}

function normalizeContractTemplate(t: Partial<ContractTemplate>): ContractTemplate {
  const kind = normalizeContractKind(t.kind);
  return {
    id: String(t.id ?? ""),
    kind,
    title: String(t.title ?? ""),
    body: String(t.body ?? ""),
    isActive: t.isActive !== false,
    updatedAt: String(t.updatedAt ?? new Date().toISOString()),
  };
}

export function normalizeContractDocument(
  d: Partial<ContractDocument>,
): ContractDocument {
  const status = CONTRACT_STATUSES.includes(
    d.status as ContractDocumentStatus,
  )
    ? (d.status as ContractDocumentStatus)
    : "draft";
  const kind = normalizeContractKind(d.kind);
  return {
    id: String(d.id ?? ""),
    templateId: String(d.templateId ?? ""),
    kind,
    status,
    title: String(d.title ?? ""),
    bodyRendered: String(d.bodyRendered ?? ""),
    adoptionId: d.adoptionId ?? null,
    surrenderId: d.surrenderId ?? null,
    hotelId: d.hotelId ?? null,
    customerName: String(d.customerName ?? ""),
    customerPhone: String(d.customerPhone ?? ""),
    customerAddress: String(d.customerAddress ?? ""),
    amountSummary: String(d.amountSummary ?? ""),
    createdAt: String(d.createdAt ?? new Date().toISOString()),
    createdByUsername: String(d.createdByUsername ?? ""),
    sentAt: d.sentAt ?? null,
    signedAt: d.signedAt ?? null,
    signatureDataUrl: d.signatureDataUrl ?? null,
    signToken: d.signToken ?? null,
    signTokenExpiresAt: d.signTokenExpiresAt ?? null,
    notes: String(d.notes ?? ""),
  };
}

export function normalizeSalesPhone(
  p: Partial<SalesPhone> & Pick<SalesPhone, "id">,
): SalesPhone {
  return {
    id: p.id,
    number: p.number ?? "",
    label: p.label ?? "",
    ownerUsername: p.ownerUsername ?? "",
    isActive: p.isActive !== false,
  };
}

export function normalizePhoneCallLog(
  e: Partial<PhoneCallDailyEntry> & Pick<PhoneCallDailyEntry, "id">,
): PhoneCallDailyEntry {
  const category = e.category;
  const cat: PhoneInquiryCategory =
    category === "sales" ||
    category === "surrender" ||
    category === "rescue_adoption"
      ? category
      : "sales";
  return {
    id: e.id,
    date: (e.date ?? "").slice(0, 10),
    phoneId: e.phoneId ?? "",
    category: cat,
    callCount: Math.max(0, e.callCount ?? 0),
    registeredByUsername: e.registeredByUsername ?? "",
    updatedAt: e.updatedAt ?? new Date().toISOString(),
  };
}

export function normalizeEmployee(
  e: Partial<Employee> & Pick<Employee, "id">,
  policy = defaultIncentivePolicy(),
): Employee {
  const role = normalizeStaffRole(e.role);
  const draft: Employee = {
    id: e.id,
    username: e.username ?? "",
    password: e.password ?? "",
    role,
    canWrite: role === "manager" ? true : e.canWrite !== false,
    name: e.name ?? "",
    title: e.title ?? "",
    phone: e.phone ?? "",
    hireDate: e.hireDate ?? "",
    leftDate:
      typeof e.leftDate === "string" && e.leftDate.length > 0
        ? e.leftDate
        : null,
    baseSalary: e.baseSalary ?? 0,
    incentiveType: e.incentiveType ?? "margin_percent",
    incentiveConfig: e.incentiveConfig ?? { marginPercent: 10 },
    isActive: e.isActive !== false,
  };
  const categories = ensureCategoryRules(draft, policy);
  return {
    ...draft,
    incentiveConfig: { ...draft.incentiveConfig, categories },
  };
}

export function normalizeIntakeSupplier(
  s: Partial<IntakeSupplier> & Pick<IntakeSupplier, "id">,
): IntakeSupplier {
  const days = Array.isArray(s.auctionDays)
    ? (s.auctionDays as IntakeSupplier["auctionDays"])
    : [];
  return {
    id: s.id,
    name: s.name ?? "",
    address: s.address ?? "",
    phone: s.phone ?? "",
    auctionDays: days,
    notes: s.notes ?? "",
  };
}

export function normalizeAdoption(
  a: Partial<AdoptionRecord> & Pick<AdoptionRecord, "id" | "species">,
): AdoptionRecord {
  return {
    id: a.id,
    species: a.species,
    managementNo: a.managementNo ?? "",
    breed: a.breed ?? "",
    gender: a.gender ?? "",
    birthDate: a.birthDate ?? "",
    farmName: a.farmName ?? "",
    intakeDate: a.intakeDate ?? "",
    supplierId: a.supplierId ?? null,
    source: a.source ?? "",
    sourcePhone: a.sourcePhone ?? "",
    sourceAddress: a.sourceAddress ?? "",
    cageNo: a.cageNo ?? "",
    color: a.color ?? "",
    kennelLocation: a.kennelLocation ?? "",
    costAmount: a.costAmount ?? 0,
    saleAmount: a.saleAmount ?? 0,
    safeMedicalAmount: a.safeMedicalAmount ?? 0,
    safeMedicalCost: a.safeMedicalCost ?? 0,
    productSalesAmount: a.productSalesAmount ?? 0,
    productCost: a.productCost ?? 0,
    consultantName: a.consultantName ?? "",
    saleDate: a.saleDate ?? null,
    saleType: a.saleType ?? null,
    sellerUsername: a.sellerUsername ?? null,
    sellerPhone: a.sellerPhone ?? "",
    customerName: a.customerName ?? "",
    customerPhone: a.customerPhone ?? "",
    customerAddress: a.customerAddress ?? "",
    paymentMethod: a.paymentMethod ?? null,
    paymentCardAmount: a.paymentCardAmount ?? 0,
    paymentCashAmount: a.paymentCashAmount ?? 0,
    paymentTransferAmount: a.paymentTransferAmount ?? 0,
    notes: a.notes ?? "",
    aftercareRefund: a.aftercareRefund ?? false,
    aftercareRefundAmount: a.aftercareRefundAmount ?? 0,
    aftercareCompensation: a.aftercareCompensation ?? false,
    aftercareCompensationNote: a.aftercareCompensationNote ?? "",
    liveBroadcastSale: a.liveBroadcastSale ?? false,
    animalRegNo: a.animalRegNo ?? "",
  };
}

export function normalizePromotion(
  p: Partial<PromotionRecord> & Pick<PromotionRecord, "id">,
): PromotionRecord {
  return {
    id: p.id,
    title: p.title ?? "",
    bannerText: p.bannerText ?? "",
    body: p.body ?? "",
    startDate: p.startDate ?? new Date().toISOString().slice(0, 10),
    endDate: p.endDate ?? new Date().toISOString().slice(0, 10),
    isActive: p.isActive ?? true,
    kind: p.kind ?? "general",
    extraIncentivePercent: p.extraIncentivePercent ?? 0,
    monthlyBonusAmount: p.monthlyBonusAmount ?? 0,
    sortOrder: p.sortOrder ?? 0,
  };
}

export function normalizeLiveBonus(
  b: Partial<LiveBroadcastMonthlyBonus> & Pick<LiveBroadcastMonthlyBonus, "id">,
): LiveBroadcastMonthlyBonus {
  return {
    id: b.id,
    promotionId: b.promotionId ?? "",
    employeeUsername: b.employeeUsername ?? "",
    year: b.year ?? new Date().getFullYear(),
    month: b.month ?? 1,
    amount: b.amount ?? 0,
    note: b.note ?? "",
  };
}

export function normalizeHotel(h: Partial<HotelRecord> & Pick<HotelRecord, "id">): HotelRecord {
  return {
    id: h.id,
    checkIn: h.checkIn ?? "",
    checkOut: h.checkOut ?? "",
    petName: h.petName ?? "",
    species: h.species ?? "dog",
    breed: h.breed ?? "",
    gender: h.gender ?? "",
    weightKg: h.weightKg ?? null,
    guardianName: h.guardianName ?? "",
    guardianPhone: h.guardianPhone ?? "",
    guardianAddress: h.guardianAddress ?? "",
    roomNo: h.roomNo ?? "",
    nightlyRate: h.nightlyRate ?? 0,
    extraCharges: h.extraCharges ?? 0,
    totalAmount: h.totalAmount ?? 0,
    staffUsername: h.staffUsername ?? null,
    paymentMethod: h.paymentMethod ?? null,
    paymentCashAmount: h.paymentCashAmount ?? 0,
    paymentCardAmount: h.paymentCardAmount ?? 0,
    notes: h.notes ?? "",
  };
}

export function normalizeExpense(
  e: Partial<ExpenseRecord> & Pick<ExpenseRecord, "id">,
): ExpenseRecord {
  return {
    id: e.id,
    expenseDate: e.expenseDate ?? "",
    category: e.category ?? "기타",
    description: e.description ?? "",
    amount: e.amount ?? 0,
    paymentType: e.paymentType ?? "",
    notes: e.notes ?? "",
  };
}

export function normalizeFixedExpense(
  f: Partial<FixedExpenseRecord> & Pick<FixedExpenseRecord, "id">,
): FixedExpenseRecord {
  return {
    id: f.id,
    category: f.category ?? "임대료/관리비",
    description: f.description ?? "",
    monthlyAmount: f.monthlyAmount ?? 0,
    effectiveFrom:
      f.effectiveFrom ?? new Date().toISOString().slice(0, 10),
    effectiveTo: f.effectiveTo ?? null,
    isActive: f.isActive ?? true,
    notes: f.notes ?? "",
  };
}

export function normalizeSurrender(
  s: Partial<SurrenderRecord> & Pick<SurrenderRecord, "id">,
): SurrenderRecord {
  return {
    id: s.id,
    intakeDate: s.intakeDate ?? "",
    petName: s.petName ?? "",
    species: s.species ?? "dog",
    breed: s.breed ?? "",
    gender: s.gender ?? "",
    age: s.age ?? "",
    prevGuardianName: s.prevGuardianName ?? "",
    prevGuardianPhone: s.prevGuardianPhone ?? "",
    prevGuardianAddress: s.prevGuardianAddress ?? "",
    reason: s.reason ?? "",
    healthStatus: s.healthStatus ?? "",
    managementFee: s.managementFee ?? 0,
    extraCost: s.extraCost ?? 0,
    staffUsername: s.staffUsername ?? null,
    status: normalizeSurrenderStatus(s.status),
    notes: s.notes ?? "",
    animalRegNo: s.animalRegNo ?? "",
    microchipKind: normalizeMicrochipKind(s.microchipKind),
  };
}

export function normalizeSettings(
  settings: Partial<TaxSettings> | undefined,
  fallback: TaxSettings,
): TaxSettings {
  const vatScope = defaultVatScope();
  return {
    ...fallback,
    ...settings,
    vatRate: settings?.vatRate ?? fallback.vatRate ?? 10,
    corporateTaxRate:
      settings?.corporateTaxRate ?? fallback.corporateTaxRate ?? 9,
    purchaseVatDeductible:
      settings?.purchaseVatDeductible ?? fallback.purchaseVatDeductible ?? true,
    adoptionPetSaleVatExempt:
      settings?.adoptionPetSaleVatExempt ??
      fallback.adoptionPetSaleVatExempt ??
      vatScope.adoptionPetSaleVatExempt,
    productSalesVatTaxable:
      settings?.productSalesVatTaxable ??
      fallback.productSalesVatTaxable ??
      vatScope.productSalesVatTaxable,
    safeMedicalVatTaxable:
      settings?.safeMedicalVatTaxable ??
      fallback.safeMedicalVatTaxable ??
      vatScope.safeMedicalVatTaxable,
    surrenderVatTaxable:
      settings?.surrenderVatTaxable ??
      fallback.surrenderVatTaxable ??
      vatScope.surrenderVatTaxable,
    hotelVatTaxable:
      settings?.hotelVatTaxable ??
      fallback.hotelVatTaxable ??
      vatScope.hotelVatTaxable,
    incentivePolicy: {
      ...fallback.incentivePolicy,
      ...(settings?.incentivePolicy ?? {}),
      productOnRevenuePercent:
        settings?.incentivePolicy?.productOnRevenuePercent ??
        fallback.incentivePolicy.productOnRevenuePercent,
    },
  };
}

export function normalizeTransferSettlement(
  e: Partial<TransferSettlementEntry> & Pick<TransferSettlementEntry, "id">,
): TransferSettlementEntry {
  return {
    id: e.id,
    transferId: e.transferId ?? "",
    executedAt: e.executedAt ?? new Date().toISOString(),
    kind: e.kind === "surrender" ? "surrender" : "adoption",
    direction: e.direction === "in" ? "in" : "out",
    peerTenantId: e.peerTenantId ?? "",
    peerTenantName: e.peerTenantName ?? "",
    entityLabel: e.entityLabel ?? "",
    revenueAmount: e.revenueAmount ?? 0,
    notes: e.notes ?? "",
  };
}

export function normalizeAll(parsed: Partial<AppData>, defaults: AppData): AppData {
  const settings = normalizeSettings(
    parsed.settings as Partial<TaxSettings> | undefined,
    defaults.settings,
  );
  const contractTemplates = mergeDefaultContractTemplates(
    ensureContractTemplates(
      Array.isArray(parsed.contractTemplates)
        ? (parsed.contractTemplates as ContractTemplate[])
        : defaults.contractTemplates,
    ).map((t) => normalizeContractTemplate(t)),
  );

  return {
    transferSettlements: (
      Array.isArray(parsed.transferSettlements)
        ? parsed.transferSettlements
        : (defaults.transferSettlements ?? [])
    ).map((e) =>
      normalizeTransferSettlement(e as TransferSettlementEntry),
    ),
    contractVendor: normalizeContractVendor(
      parsed.contractVendor ?? defaults.contractVendor,
    ),
    contractTemplates,
    contractDocuments: (
      Array.isArray(parsed.contractDocuments)
        ? parsed.contractDocuments
        : (defaults.contractDocuments ?? [])
    ).map((d) => normalizeContractDocument(d as ContractDocument)),
    intakeSuppliers: (
      Array.isArray(parsed.intakeSuppliers)
        ? parsed.intakeSuppliers
        : (defaults.intakeSuppliers ?? [])
    ).map((s) => normalizeIntakeSupplier(s as IntakeSupplier)),
    employees: (Array.isArray(parsed.employees)
      ? parsed.employees
      : defaults.employees
    ).map((e) => normalizeEmployee(e as Employee, settings.incentivePolicy)),
    adoptions: (Array.isArray(parsed.adoptions)
      ? parsed.adoptions
      : defaults.adoptions
    ).map((a) =>
      normalizeAdoption(a as AdoptionRecord),
    ),
    hotels: (Array.isArray(parsed.hotels)
      ? parsed.hotels
      : defaults.hotels
    ).map((h) => normalizeHotel(h as HotelRecord)),
    surrenders: (Array.isArray(parsed.surrenders)
      ? parsed.surrenders
      : defaults.surrenders
    ).map((s) => normalizeSurrender(s as SurrenderRecord)),
    expenses: Array.isArray(parsed.expenses)
      ? parsed.expenses
      : defaults.expenses,
    fixedExpenses: (
      Array.isArray(parsed.fixedExpenses)
        ? parsed.fixedExpenses
        : (defaults.fixedExpenses ?? [])
    ).map((f) => normalizeFixedExpense(f as FixedExpenseRecord)),
    promotions: migratePromotionsIfNeeded(
      Array.isArray(parsed.promotions)
        ? parsed.promotions.map((p) =>
            normalizePromotion(p as PromotionRecord),
          )
        : [],
    ).map((p) => normalizePromotion(p)),
    liveBroadcastMonthlyBonuses: (
      Array.isArray(parsed.liveBroadcastMonthlyBonuses)
        ? parsed.liveBroadcastMonthlyBonuses
        : (defaults.liveBroadcastMonthlyBonuses ?? [])
    ).map((b) => normalizeLiveBonus(b as LiveBroadcastMonthlyBonus)),
    adjustments: Array.isArray(parsed.adjustments)
      ? parsed.adjustments
      : defaults.adjustments,
    settings,
    auditLogs: Array.isArray(parsed.auditLogs)
      ? parsed.auditLogs
      : (defaults.auditLogs ?? []),
    ...(() => {
      const ensured = ensurePhoneCallData(
        Array.isArray(parsed.salesPhones)
          ? (parsed.salesPhones as SalesPhone[])
          : defaults.salesPhones,
        Array.isArray(parsed.phoneCallLogs)
          ? (parsed.phoneCallLogs as PhoneCallDailyEntry[])
          : defaults.phoneCallLogs,
      );
      return {
        salesPhones: ensured.salesPhones.map((p) => normalizeSalesPhone(p)),
        phoneCallLogs: ensured.phoneCallLogs.map((e) =>
          normalizePhoneCallLog(e),
        ),
      };
    })(),
  };
}