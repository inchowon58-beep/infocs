import { defaultIncentivePolicy } from "@/lib/adoption-economics";
import {
  defaultPromotions,
  migratePromotionsIfNeeded,
} from "@/lib/default-promotions";
import { normalizeSurrenderStatus } from "@/lib/surrender-status";
import type {
  AdoptionRecord,
  AppData,
  HotelRecord,
  FixedExpenseRecord,
  LiveBroadcastMonthlyBonus,
  PromotionRecord,
  SurrenderRecord,
  TaxSettings,
} from "@/lib/types";

export function normalizeAdoption(
  a: Partial<AdoptionRecord> & Pick<AdoptionRecord, "id" | "species">,
): AdoptionRecord {
  return {
    id: a.id,
    species: a.species,
    managementNo: a.managementNo ?? "",
    breed: a.breed ?? "",
    gender: a.gender ?? "",
    intakeDate: a.intakeDate ?? "",
    source: a.source ?? "",
    kennelLocation: a.kennelLocation ?? "",
    costAmount: a.costAmount ?? 0,
    saleAmount: a.saleAmount ?? 0,
    safeMedicalAmount: a.safeMedicalAmount ?? 0,
    safeMedicalCost: a.safeMedicalCost ?? 0,
    productSalesAmount: a.productSalesAmount ?? 0,
    productCost: a.productCost ?? 0,
    consultantName: a.consultantName ?? "",
    saleDate: a.saleDate ?? null,
    sellerUsername: a.sellerUsername ?? null,
    sellerPhone: a.sellerPhone ?? "",
    customerName: a.customerName ?? "",
    customerPhone: a.customerPhone ?? "",
    customerAddress: a.customerAddress ?? "",
    paymentMethod: a.paymentMethod ?? null,
    notes: a.notes ?? "",
    aftercareRefund: a.aftercareRefund ?? false,
    aftercareRefundAmount: a.aftercareRefundAmount ?? 0,
    aftercareCompensation: a.aftercareCompensation ?? false,
    aftercareCompensationNote: a.aftercareCompensationNote ?? "",
    liveBroadcastSale: a.liveBroadcastSale ?? false,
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
    notes: h.notes ?? "",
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
  };
}

export function normalizeSettings(
  settings: Partial<TaxSettings> | undefined,
  fallback: TaxSettings,
): TaxSettings {
  return {
    ...fallback,
    ...settings,
    incentivePolicy: {
      ...fallback.incentivePolicy,
      ...(settings?.incentivePolicy ?? {}),
    },
  };
}

export function normalizeAll(parsed: Partial<AppData>, defaults: AppData): AppData {
  return {
    employees: Array.isArray(parsed.employees)
      ? parsed.employees
      : defaults.employees,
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
    settings: normalizeSettings(
      parsed.settings as Partial<TaxSettings> | undefined,
      defaults.settings,
    ),
  };
}