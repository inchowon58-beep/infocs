import { defaultIncentivePolicy } from "./adoption-economics";
import type { EmployeeMonthStats } from "./calculations";
import { roundMoney } from "./employee-incentive-labels";
import type {
  AppData,
  CategoryIncentiveMode,
  CategoryIncentiveRule,
  Employee,
  IncentiveCategoryKey,
  IncentiveConfig,
  IncentivePolicySettings,
} from "./types";

export const INCENTIVE_CATEGORY_ORDER: IncentiveCategoryKey[] = [
  "adoption",
  "product",
  "safeMedical",
  "hotel",
  "surrender",
];

export const CATEGORY_LABELS: Record<IncentiveCategoryKey, string> = {
  adoption: "분양",
  product: "용품",
  safeMedical: "안심메디컬",
  hotel: "호텔",
  surrender: "파양",
};

export const MODE_LABELS: Record<CategoryIncentiveMode, string> = {
  per_unit: "건당",
  margin_percent: "마진 %",
  revenue_percent: "매출 %",
};

function rule(
  mode: CategoryIncentiveMode,
  value: number,
): CategoryIncentiveRule {
  return { mode, value: Number(value) || 0 };
}

export type FullCategoryRules = Record<
  IncentiveCategoryKey,
  CategoryIncentiveRule
>;

export function defaultCategoryRules(
  policy: IncentivePolicySettings,
): FullCategoryRules {
  return {
    adoption: rule("margin_percent", policy.adoptionOnMarginPercent),
    product: rule("margin_percent", policy.productOnMarginPercent),
    safeMedical: rule(
      "revenue_percent",
      policy.safeMedicalOnAmountPercent,
    ),
    hotel: rule("margin_percent", 0),
    surrender: rule("margin_percent", 0),
  };
}

/** 기존 직원 단일 방식 → 카테고리별 규칙 */
export function ensureCategoryRules(
  employee: Pick<Employee, "incentiveType" | "incentiveConfig">,
  policy: IncentivePolicySettings,
): FullCategoryRules {
  const cfg = employee.incentiveConfig ?? {};
  const existing = cfg.categories;
  if (existing?.adoption && existing.product && existing.safeMedical) {
    return {
      ...defaultCategoryRules(policy),
      ...existing,
      hotel: existing.hotel ?? defaultCategoryRules(policy).hotel,
      surrender:
        existing.surrender ?? defaultCategoryRules(policy).surrender,
    };
  }

  const defaults = defaultCategoryRules(policy);
  const categories = { ...defaults };

  if (employee.incentiveType === "per_sale") {
    categories.adoption = rule("per_unit", cfg.amountPerSale ?? 0);
  } else if (cfg.adoptionIncentivePercent != null) {
    categories.adoption = rule(
      "margin_percent",
      cfg.adoptionIncentivePercent,
    );
  } else if (employee.incentiveType === "tiered_revenue") {
    const tiers = [...(cfg.tiers ?? [])].sort(
      (a, b) => b.minRevenue - a.minRevenue,
    );
    const pct = tiers[0]?.percent ?? 0;
    categories.hotel = rule("revenue_percent", pct);
    categories.surrender = rule("revenue_percent", pct);
  } else {
    categories.adoption = rule(
      "margin_percent",
      cfg.adoptionIncentivePercent ?? policy.adoptionOnMarginPercent,
    );
  }

  const productRev =
    cfg.productIncentiveOnRevenuePercent ?? policy.productOnRevenuePercent;
  const productMargin =
    cfg.productIncentivePercent ?? policy.productOnMarginPercent;
  if (productRev > 0 && !cfg.productIncentivePercent) {
    categories.product = rule("revenue_percent", productRev);
  } else {
    categories.product = rule("margin_percent", productMargin);
  }

  if (cfg.safeMedicalIncentivePercent != null) {
    categories.safeMedical = rule(
      "revenue_percent",
      cfg.safeMedicalIncentivePercent,
    );
  }

  if (
    employee.incentiveType === "margin_percent" &&
    cfg.marginPercent != null &&
    !existing?.hotel
  ) {
    const hotelRule = cfg.useRevenueForPercent
      ? rule("revenue_percent", cfg.marginPercent)
      : rule("margin_percent", cfg.marginPercent);
    categories.hotel = hotelRule;
    categories.surrender = { ...hotelRule };
  }

  return categories;
}

export function getCategoryRule(
  employee: Employee,
  policy: IncentivePolicySettings,
  category: IncentiveCategoryKey,
): CategoryIncentiveRule {
  const categories = ensureCategoryRules(employee, policy);
  const defaults = defaultCategoryRules(policy);
  return categories[category] ?? defaults[category] ?? rule("margin_percent", 0);
}

export function ruleRateLabel(rule: CategoryIncentiveRule): string {
  switch (rule.mode) {
    case "per_unit":
      return `건당 ${rule.value.toLocaleString("ko-KR")}원`;
    case "margin_percent":
      return `마진 ${rule.value}%`;
    case "revenue_percent":
      return `매출 ${rule.value}%`;
    default:
      return "-";
  }
}

export interface IncentiveBases {
  margin: number;
  revenue: number;
  unitCount: number;
}

export function calcIncentiveByRule(
  rule: CategoryIncentiveRule,
  bases: IncentiveBases,
  promoExtraPercent = 0,
): number {
  const v = rule.value ?? 0;
  switch (rule.mode) {
    case "per_unit":
      return bases.unitCount * v;
    case "margin_percent":
      return (bases.margin * (v + promoExtraPercent)) / 100;
    case "revenue_percent":
      return (bases.revenue * (v + promoExtraPercent)) / 100;
    default:
      return 0;
  }
}

export function categoryBasesFromStats(
  category: IncentiveCategoryKey,
  stats: EmployeeMonthStats,
): IncentiveBases {
  switch (category) {
    case "adoption":
      return {
        margin: stats.adoptionMargin,
        revenue: stats.adoptionRevenue,
        unitCount: stats.adoptionCount,
      };
    case "product":
      return {
        margin: stats.productMargin,
        revenue: stats.productRevenue,
        unitCount: stats.productDealCount,
      };
    case "safeMedical":
      return {
        margin: stats.safeMedicalRevenue,
        revenue: stats.safeMedicalRevenue,
        unitCount: stats.safeMedicalDealCount,
      };
    case "hotel":
      return {
        margin: stats.hotelRevenue,
        revenue: stats.hotelRevenue,
        unitCount: stats.hotelCount,
      };
    case "surrender":
      return {
        margin: stats.surrenderNet,
        revenue: stats.surrenderRevenue,
        unitCount: stats.surrenderCount,
      };
    default:
      return { margin: 0, revenue: 0, unitCount: 0 };
  }
}

export function calcMonthlyCategoryIncentive(
  employee: Employee,
  data: AppData,
  category: IncentiveCategoryKey,
  stats: EmployeeMonthStats,
): number {
  const policy =
    data.settings.incentivePolicy ?? defaultIncentivePolicy();
  const rule = getCategoryRule(employee, policy, category);
  const bases = categoryBasesFromStats(category, stats);
  return roundMoney(calcIncentiveByRule(rule, bases));
}

export function incentiveRateLabelsFromRules(
  employee: Employee,
  data: AppData,
): Record<IncentiveCategoryKey, string> {
  const policy =
    data.settings.incentivePolicy ?? defaultIncentivePolicy();
  const categories = ensureCategoryRules(employee, policy);
  const merged = ensureCategoryRules(employee, policy);
  return {
    adoption: ruleRateLabel(merged.adoption),
    product: ruleRateLabel(merged.product),
    safeMedical: ruleRateLabel(merged.safeMedical),
    hotel: ruleRateLabel(merged.hotel),
    surrender: ruleRateLabel(merged.surrender),
  };
}