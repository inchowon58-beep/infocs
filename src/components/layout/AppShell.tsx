"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Menu } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { MobileFieldNav } from "@/components/layout/MobileFieldNav";
import { MobileMenuDrawer } from "@/components/layout/MobileMenuDrawer";
import { Sidebar } from "@/components/layout/Sidebar";
import { titleForPath } from "@/lib/nav-config";
import { useAppData } from "@/hooks/useAppData";
import { setAuditActor } from "@/lib/audit-actor";
import {
  findStaff,
  resolveSessionUser,
  roleBadge,
} from "@/lib/permissions";
import type { Employee, SessionUser } from "@/lib/types";

const JwtContext = createContext<SessionUser | null>(null);
const SessionContext = createContext<SessionUser | null>(null);
const StaffContext = createContext<Employee | undefined>(undefined);

export function useSession(): SessionUser | null {
  return useContext(SessionContext);
}

export function useStaffProfile(): Employee | undefined {
  return useContext(StaffContext);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data, ready: dataReady } = useAppData();
  const [jwtUser, setJwtUser] = useState<SessionUser | null>(null);
  const [checked, setChecked] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const user = useMemo(
    () => resolveSessionUser(jwtUser, data ?? null),
    [jwtUser, data],
  );
  const staff = useMemo(
    () => findStaff(data ?? null, jwtUser?.username),
    [data, jwtUser?.username],
  );

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((json: { user: SessionUser | null }) => {
        if (cancelled) return;
        if (!json.user) {
          router.replace("/");
          return;
        }
        setJwtUser(json.user);
        setChecked(true);
      })
      .catch(() => {
        if (!cancelled) router.replace("/");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    setAuditActor(user);
  }, [user]);

  return (
    <JwtContext.Provider value={jwtUser}>
      <SessionContext.Provider value={user}>
        <StaffContext.Provider value={staff}>
          <div className="app-canvas relative flex min-h-screen">
            {user ? (
              <Sidebar user={user} />
            ) : (
              <aside className="hidden w-[17rem] shrink-0 border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] md:block" />
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              {user ? (
                <>
                  <header className="sticky top-0 z-20 hidden h-14 items-center border-b border-slate-200/60 bg-white/80 px-6 backdrop-blur-md md:flex">
                    <p className="text-sm text-slate-600">
                      <span className="font-medium text-slate-900">
                        {user.name}
                      </span>
                      <span className="text-slate-400"> · {user.username}</span>
                      <span className="ml-2.5 inline-flex items-center rounded-full border border-indigo-200/60 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800">
                        {roleBadge(user, staff)}
                      </span>
                    </p>
                  </header>
                  <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200/60 bg-white/90 px-4 backdrop-blur-md pt-[env(safe-area-inset-top)] md:hidden">
                    <button
                      type="button"
                      aria-label="메뉴 열기"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white"
                      onClick={() => setMobileMenuOpen(true)}
                    >
                      <Menu className="h-5 w-5 text-slate-700" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold text-slate-900">
                        {titleForPath(pathname)}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {user.name}
                      </p>
                    </div>
                  </header>
                  <MobileMenuDrawer
                    user={user}
                    open={mobileMenuOpen}
                    onClose={() => setMobileMenuOpen(false)}
                  />
                  <MobileFieldNav />
                </>
              ) : null}
              <main className="main-scroll relative flex-1 overflow-auto p-4 pb-24 md:p-8 md:pb-8">
                <div className="mx-auto max-w-[1600px]">{children}</div>
              </main>
            </div>
            {!user && checked === false ? (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-900/10 backdrop-blur-[2px]">
                <p className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/60 bg-white px-6 py-4 text-sm font-medium text-slate-600 shadow-lg">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                  세션 확인 중…
                </p>
              </div>
            ) : null}
            {user && !dataReady ? (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-900/10 backdrop-blur-[2px]">
                <p className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/60 bg-white px-6 py-4 text-sm font-medium text-slate-600 shadow-lg">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                  서버 데이터 불러오는 중…
                </p>
              </div>
            ) : null}
          </div>
        </StaffContext.Provider>
      </SessionContext.Provider>
    </JwtContext.Provider>
  );
}