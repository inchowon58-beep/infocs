import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Cat,
  Dog,
  FileSignature,
  FileSpreadsheet,
  HeartCrack,
  History,
  LayoutDashboard,
  Package,
  Phone,
  Users,
  Wallet,
} from "lucide-react";
import {
  filterNavByModules,
  modulesForSession,
} from "@/lib/tenant/modules";
import type { SessionUser } from "@/lib/types";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const masterNav: NavItem[] = [
  { href: "/dashboard", label: "종합 대시보드", icon: LayoutDashboard },
  { href: "/adoptions/dog", label: "강아지분양", icon: Dog },
  { href: "/adoptions/cat", label: "고양이분양", icon: Cat },
  { href: "/hotel", label: "호텔관리", icon: Building2 },
  { href: "/inventory", label: "재고관리", icon: Package },
  { href: "/surrender", label: "파양관리", icon: HeartCrack },
  { href: "/expenses", label: "비용/지출", icon: Wallet },
  { href: "/phone-calls", label: "전화량 등록", icon: Phone },
  { href: "/employees", label: "직원·급여설정", icon: Users },
  { href: "/audit", label: "변경 이력·복구", icon: History },
  { href: "/transfers", label: "업체 간 이관", icon: ArrowLeftRight },
  { href: "/reports", label: "세무/순수익", icon: FileSpreadsheet },
  { href: "/contracts", label: "전자계약서", icon: FileSignature },
];

export const managerNav: NavItem[] = [
  { href: "/dashboard", label: "종합 대시보드", icon: LayoutDashboard },
  { href: "/adoptions/dog", label: "강아지분양", icon: Dog },
  { href: "/adoptions/cat", label: "고양이분양", icon: Cat },
  { href: "/hotel", label: "호텔관리", icon: Building2 },
  { href: "/inventory", label: "재고관리", icon: Package },
  { href: "/surrender", label: "파양관리", icon: HeartCrack },
  { href: "/expenses", label: "비용/지출", icon: Wallet },
  { href: "/phone-calls", label: "전화량 등록", icon: Phone },
  { href: "/contracts", label: "전자계약서", icon: FileSignature },
];

export const employeeNav: NavItem[] = [
  { href: "/my", label: "내 급여·실적", icon: BarChart3 },
  { href: "/phone-calls", label: "전화량 등록", icon: Phone },
  { href: "/adoptions/dog", label: "강아지분양", icon: Dog },
  { href: "/adoptions/cat", label: "고양이분양", icon: Cat },
  { href: "/hotel", label: "호텔관리", icon: Building2 },
  { href: "/inventory", label: "재고관리", icon: Package },
  { href: "/surrender", label: "파양관리", icon: HeartCrack },
  { href: "/contracts", label: "전자계약서", icon: FileSignature },
];

/** 모바일 하단 빠른 이동 (현장 등록용) */
export const fieldMobileNav: NavItem[] = [
  { href: "/phone-calls", label: "전화", icon: Phone },
  { href: "/adoptions/dog", label: "강아지", icon: Dog },
  { href: "/adoptions/cat", label: "고양이", icon: Cat },
  { href: "/surrender", label: "파양", icon: HeartCrack },
  { href: "/hotel", label: "호텔", icon: Building2 },
];

export function navFor(user: SessionUser): NavItem[] {
  const base =
    user.role === "master"
      ? masterNav
      : user.role === "manager"
        ? managerNav
        : employeeNav;
  if (!user.tenantId) return base;
  return filterNavByModules(base, modulesForSession(user.tenantModules));
}

export function fieldNavFor(user: SessionUser): NavItem[] {
  if (!user.tenantId) return fieldMobileNav;
  return filterNavByModules(
    fieldMobileNav,
    modulesForSession(user.tenantModules),
  );
}

export function pathnameMatches(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (pathname.startsWith(`${href}/`)) return true;
  if (href === "/inventory" && pathname.startsWith("/inventory")) return true;
  return false;
}

const TITLE_MAP: Record<string, string> = {
  "/dashboard": "대시보드",
  "/phone-calls": "전화량",
  "/adoptions/dog": "강아지 분양",
  "/adoptions/cat": "고양이 분양",
  "/hotel": "호텔",
  "/surrender": "파양",
  "/surrender/in-care": "파양 보유중",
  "/inventory": "재고",
  "/expenses": "비용",
  "/employees": "직원·급여",
  "/audit": "변경 이력",
  "/reports": "세무",
  "/my": "내 실적",
  "/contracts": "전자계약서",
  "/transfers": "업체 간 이관",
};

export function titleForPath(pathname: string): string {
  if (TITLE_MAP[pathname]) return TITLE_MAP[pathname];
  for (const [path, title] of Object.entries(TITLE_MAP)) {
    if (pathname.startsWith(path + "/")) return title;
  }
  return "INFOCS ERP";
}