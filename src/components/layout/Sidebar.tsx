"use client";

import { clsx } from "clsx";
import { LogOut, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { navFor, pathnameMatches } from "@/lib/nav-config";
import type { SessionUser } from "@/lib/types";

export function Sidebar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const nav = navFor(user);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <aside className="hidden w-[17rem] shrink-0 flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] md:flex">
      <div className="border-b border-[var(--sidebar-border)] px-5 py-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-900/40">
            <Sparkles className="h-4 w-4 text-white" />
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">
              INFOCS ERP
            </p>
            <p className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
              {user.tenantName ?? "Operations"}
            </p>
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5">
          <p className="truncate text-sm font-medium text-slate-200">
            {user.name}
          </p>
          <p className="truncate text-xs text-slate-500">{user.username}</p>
        </div>
      </div>
      <nav className="main-scroll flex-1 space-y-0.5 overflow-y-auto p-3">
        {nav.map((item) => {
          const active = pathnameMatches(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-all duration-200",
                active
                  ? "bg-white/[0.08] font-medium text-[var(--sidebar-text-active)] shadow-inner ring-1 ring-white/10"
                  : "hover:bg-white/[0.04] hover:text-slate-200",
              )}
            >
              <span
                className={clsx(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                  active
                    ? "bg-indigo-500/20 text-indigo-300"
                    : "bg-white/[0.04] text-slate-500 group-hover:text-slate-300",
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              {item.label}
              {active ? (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--gold)]" />
              ) : null}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-[var(--sidebar-border)] p-3">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-200"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.04]">
            <LogOut className="h-4 w-4" />
          </span>
          로그아웃
        </button>
      </div>
    </aside>
  );
}