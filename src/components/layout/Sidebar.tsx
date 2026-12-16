"use client";

import { clsx } from "clsx";
import {
  BarChart3,
  Building2,
  Cat,
  Dog,
  FileSpreadsheet,
  HeartCrack,
  LayoutDashboard,
  LogOut,
  Package,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { SessionUser } from "@/lib/types";

const masterNav = [
  { href: "/dashboard", label: "종합 대시보드", icon: LayoutDashboard },
  { href: "/adoptions/dog", label: "강아지분양", icon: Dog },
  { href: "/adoptions/cat", label: "고양이분양", icon: Cat },
  { href: "/hotel", label: "호텔관리", icon: Building2 },
  { href: "/inventory", label: "재고관리", icon: Package },
  { href: "/surrender", label: "파양관리", icon: HeartCrack },
  { href: "/expenses", label: "비용/지출", icon: Wallet },
  { href: "/employees", label: "직원·급여설정", icon: Users },
  { href: "/reports", label: "세무/순수익", icon: FileSpreadsheet },
];

const employeeNav = [
  { href: "/my", label: "내 급여·실적", icon: BarChart3 },
  { href: "/adoptions/dog", label: "강아지분양", icon: Dog },
  { href: "/adoptions/cat", label: "고양이분양", icon: Cat },
  { href: "/hotel", label: "호텔관리", icon: Building2 },
  { href: "/inventory", label: "재고관리", icon: Package },
  { href: "/surrender", label: "파양관리", icon: HeartCrack },
];

export function Sidebar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const nav = user.role === "master" ? masterNav : employeeNav;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-slate-50">
      <div className="border-b border-slate-200 px-4 py-4">
        <p className="text-xs font-medium text-blue-700">지니펫 내부 ERP</p>
        <p className="mt-1 text-sm font-semibold text-slate-900">
          {user.name}
        </p>
        <p className="text-xs text-slate-500">{user.username}</p>
      </div>
      <nav className="flex-1 space-y-0.5 p-2">
        {nav.map((item) => {
          const active =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`) ||
            (item.href === "/inventory" && pathname.startsWith("/inventory"));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm",
                active
                  ? "bg-white font-medium text-blue-800 shadow-sm ring-1 ring-slate-200"
                  : "text-slate-600 hover:bg-white/80",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="p-2">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-white"
        >
          <LogOut className="h-4 w-4" />
          로그아웃
        </button>
      </div>
    </aside>
  );
}