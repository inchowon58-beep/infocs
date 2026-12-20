import { defaultContractTemplates } from "@/lib/default-contract-templates";
import { defaultPromotions } from "@/lib/default-promotions";
import { normalizeAdoption, normalizeAll } from "@/lib/store/normalize-records";
import { newId } from "@/lib/store/storage";
import type { AppData, Employee } from "@/lib/types";

/** 데모·샘플용 (개인정보 마스킹) */
export const DEMO_PHONE = "010-111-1111";

const demoEmployees: Employee[] = [
  {
    id: "in1",
    username: "in1",
    password: "in1",
    role: "employee",
    name: "분양담당",
    title: "분양 담당",
    phone: DEMO_PHONE,
    hireDate: "2024-03-01",
    leftDate: null,
    baseSalary: 2_500_000,
    incentiveType: "margin_percent",
    incentiveConfig: { marginPercent: 10 },
    canWrite: true,
    isActive: true,
  },
  {
    id: "in2",
    username: "in2",
    password: "in2",
    role: "employee",
    name: "호텔담당",
    title: "호텔 담당",
    phone: DEMO_PHONE,
    hireDate: "2024-06-15",
    leftDate: null,
    baseSalary: 2_300_000,
    incentiveType: "per_sale",
    incentiveConfig: { amountPerSale: 50_000 },
    canWrite: true,
    isActive: true,
  },
  {
    id: "in3",
    username: "in3",
    password: "in3",
    role: "manager",
    name: "매니저",
    title: "매장 매니저",
    phone: DEMO_PHONE,
    hireDate: "2025-01-10",
    leftDate: null,
    baseSalary: 2_800_000,
    incentiveType: "margin_percent",
    incentiveConfig: { marginPercent: 8 },
    canWrite: true,
    isActive: true,
  },
];

function pickOne<T>(items: T[] | undefined, fallback: T): T {
  if (!items?.length) return fallback;
  return items[0]!;
}

/** normalizeAll 두 번째 인자용 빈 껍데기 (undefined.map 방지) */
function emptyNormalizeDefaults(): AppData {
  return {
    employees: [],
    intakeSuppliers: [],
    contractVendor: {
      tradeName: "",
      representative: "",
      address: "",
      phone: "",
      registrationNo: "",
      sealDataUrl: null,
    },
    contractTemplates: [],
    contractDocuments: [],
    adoptions: [],
    hotels: [],
    surrenders: [],
    expenses: [],
    fixedExpenses: [],
    promotions: [],
    liveBroadcastMonthlyBonuses: [],
    adjustments: [],
    settings: {
      vatRate: 10,
      purchaseVatDeductible: true,
      corporateTaxRate: 9,
      adoptionPetSaleVatExempt: true,
      productSalesVatTaxable: true,
      safeMedicalVatTaxable: true,
      surrenderVatTaxable: true,
      hotelVatTaxable: false,
      incentivePolicy: {
        adoptionOnMarginPercent: 5,
        productOnMarginPercent: 10,
        productOnRevenuePercent: 0,
        safeMedicalOnAmountPercent: 10,
      },
    },
    auditLogs: [],
    salesPhones: [],
    phoneCallLogs: [],
    transferSettlements: [],
  };
}

/** 신규 업체·초기화용 — 메뉴별 샘플 1건 + 마스킹 */
export function createDemoAppData(): AppData {
  const intakeId = newId();
  const supplierPhone = DEMO_PHONE;
  const partial: Partial<AppData> = {
    employees: demoEmployees,
    intakeSuppliers: [
      {
        id: intakeId,
        name: "샘플 입고처",
        address: "샘플 주소",
        phone: supplierPhone,
        auctionDays: ["mon", "wed"],
        notes: "데모용 입고처",
      },
    ],
    contractVendor: {
      tradeName: "인포씨에스 (INFOCS)",
      representative: "",
      address: "",
      phone: DEMO_PHONE,
      registrationNo: "",
      sealDataUrl: null,
    },
    contractTemplates: defaultContractTemplates(),
    contractDocuments: [],
    adoptions: [
      normalizeAdoption({
        id: newId(),
        species: "dog",
        managementNo: "SAMPLE-DOG-001",
        breed: "말티즈",
        gender: "남아",
        intakeDate: "2026-12-01",
        source: "샘플 입고처",
        kennelLocation: "A-1",
        costAmount: 300_000,
        saleAmount: 0,
        consultantName: "분양담당",
        sellerPhone: DEMO_PHONE,
        notes: "데모 재고 샘플 (강아지)",
      }),
      normalizeAdoption({
        id: newId(),
        species: "cat",
        managementNo: "SAMPLE-CAT-001",
        breed: "코숏",
        gender: "여아",
        intakeDate: "2026-12-02",
        source: "샘플 입고처",
        kennelLocation: "B-1",
        costAmount: 200_000,
        saleAmount: 0,
        consultantName: "분양담당",
        sellerPhone: DEMO_PHONE,
        notes: "데모 재고 샘플 (고양이)",
      }),
    ],
    hotels: [
      {
        id: newId(),
        checkIn: "2026-12-10",
        checkOut: "2026-12-11",
        petName: "샘플댕",
        species: "dog",
        breed: "말티즈",
        gender: "중성",
        weightKg: null,
        guardianName: "샘플고객",
        guardianPhone: DEMO_PHONE,
        guardianAddress: "샘플 주소",
        roomNo: "H-1",
        nightlyRate: 50_000,
        extraCharges: 0,
        totalAmount: 50_000,
        staffUsername: "in2",
        paymentMethod: "card",
        paymentCashAmount: 0,
        paymentCardAmount: 50_000,
        notes: "데모 호텔 샘플",
      },
    ],
    surrenders: [
      {
        id: newId(),
        intakeDate: "2026-12-05",
        petName: "샘플이",
        species: "dog",
        breed: "믹스",
        gender: "중성",
        age: "3살",
        prevGuardianName: "샘플보호자",
        prevGuardianPhone: DEMO_PHONE,
        prevGuardianAddress: "샘플 주소",
        reason: "데모 파양 접수",
        healthStatus: "양호",
        managementFee: 300_000,
        extraCost: 0,
        staffUsername: "in3",
        status: "보호중",
        notes: "데모 파양 샘플",
        animalRegNo: "",
        microchipKind: "",
      },
    ],
    expenses: [],
    fixedExpenses: [],
    promotions: defaultPromotions(),
    liveBroadcastMonthlyBonuses: [],
    adjustments: [],
    settings: {
      vatRate: 10,
      purchaseVatDeductible: true,
      corporateTaxRate: 9,
      adoptionPetSaleVatExempt: true,
      productSalesVatTaxable: true,
      safeMedicalVatTaxable: true,
      surrenderVatTaxable: true,
      hotelVatTaxable: false,
      incentivePolicy: {
        adoptionOnMarginPercent: 5,
        productOnMarginPercent: 10,
        productOnRevenuePercent: 0,
        safeMedicalOnAmountPercent: 10,
      },
    },
    auditLogs: [],
    salesPhones: [
      {
        id: "phone-sales-1",
        number: DEMO_PHONE,
        label: "상담 1번",
        ownerUsername: "in1",
        isActive: true,
      },
    ],
    phoneCallLogs: [
      {
        id: newId(),
        date: "2026-12-01",
        phoneId: "phone-sales-1",
        category: "sales" as const,
        callCount: 3,
        registeredByUsername: "in1",
        updatedAt: new Date().toISOString(),
      },
    ],
  };

  return normalizeAll(partial as Partial<AppData>, emptyNormalizeDefaults());
}

const PHONE_FIELD_NAMES = new Set([
  "phone",
  "customerPhone",
  "sellerPhone",
  "guardianPhone",
  "prevGuardianPhone",
  "sourcePhone",
  "number",
]);

function maskPhoneValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const digits = value.replace(/\D/g, "");
  if (digits.length < 9) return value;
  if (/^01[0-9]/.test(digits) || digits.length >= 10) {
    return DEMO_PHONE;
  }
  return value;
}

function deepMaskPhones(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map(deepMaskPhones);
  }
  if (obj && typeof obj === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (PHONE_FIELD_NAMES.has(k)) {
        out[k] = maskPhoneValue(v);
      } else {
        out[k] = deepMaskPhones(v);
      }
    }
    return out;
  }
  return obj;
}

function maskPersonalNames(data: AppData): AppData {
  const clone = structuredClone(data) as AppData;
  for (const a of clone.adoptions) {
    if (a.customerName) a.customerName = "샘플고객";
    if (a.customerAddress) a.customerAddress = "샘플 주소";
    if (a.customerPhone) a.customerPhone = DEMO_PHONE;
    if (a.sellerPhone) a.sellerPhone = DEMO_PHONE;
  }
  for (const h of clone.hotels) {
    if (h.guardianName) h.guardianName = "샘플고객";
    if (h.guardianAddress) h.guardianAddress = "샘플 주소";
    if (h.guardianPhone) h.guardianPhone = DEMO_PHONE;
  }
  for (const s of clone.surrenders) {
    if (s.prevGuardianName) s.prevGuardianName = "샘플보호자";
    if (s.prevGuardianAddress) s.prevGuardianAddress = "샘플 주소";
    if (s.prevGuardianPhone) s.prevGuardianPhone = DEMO_PHONE;
  }
  for (const e of clone.employees) {
    if (e.phone) e.phone = DEMO_PHONE;
  }
  for (const d of clone.contractDocuments ?? []) {
    if (d.customerName) d.customerName = "샘플고객";
    if (d.customerPhone) d.customerPhone = DEMO_PHONE;
    if (d.customerAddress) d.customerAddress = "샘플 주소";
  }
  if (clone.contractVendor?.phone) {
    clone.contractVendor.phone = DEMO_PHONE;
  }
  return clone;
}

function firstUnsoldDog(data: AppData) {
  return (
    data.adoptions.find((a) => a.species === "dog" && !a.saleDate) ??
    data.adoptions.find((a) => a.species === "dog")
  );
}

function firstUnsoldCat(data: AppData) {
  return (
    data.adoptions.find((a) => a.species === "cat" && !a.saleDate) ??
    data.adoptions.find((a) => a.species === "cat")
  );
}

/** 운영 DB를 샘플 1건씩 + 전화번호 마스킹으로 축소 */
export function scrubToDemoAppData(source: AppData): AppData {
  const demo = createDemoAppData();
  const dog = firstUnsoldDog(source);
  const cat = firstUnsoldCat(source);
  const hotel = pickOne(source.hotels, demo.hotels[0]!);
  const surrender = pickOne(source.surrenders, demo.surrenders[0]!);
  const supplier = pickOne(source.intakeSuppliers, demo.intakeSuppliers[0]!);
  const phone = pickOne(source.salesPhones, demo.salesPhones[0]!);
  const log = pickOne(source.phoneCallLogs, demo.phoneCallLogs[0]!);

  const merged: Partial<AppData> = {
    ...demo,
    employees: source.employees?.length ? source.employees : demo.employees,
    intakeSuppliers: [supplier],
    adoptions: [dog ?? demo.adoptions[0]!, cat ?? demo.adoptions[1]!].filter(
      Boolean,
    ),
    hotels: [hotel],
    surrenders: [surrender],
    expenses: [],
    adjustments: [],
    auditLogs: [],
    contractDocuments: (source.contractDocuments ?? []).slice(0, 1),
    salesPhones: [
      {
        ...phone,
        id: phone.id || "phone-sales-1",
        number: DEMO_PHONE,
      },
    ],
    phoneCallLogs: [
      {
        ...log,
        phoneId: phone.id || "phone-sales-1",
      },
    ],
    contractVendor: source.contractVendor?.tradeName
      ? {
          ...source.contractVendor,
          phone: DEMO_PHONE,
        }
      : demo.contractVendor,
  };

  const normalized = normalizeAll(merged, demo);
  return deepMaskPhones(maskPersonalNames(normalized)) as AppData;
}