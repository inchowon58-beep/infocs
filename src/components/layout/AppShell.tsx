"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Menu } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { MobileFieldNav } from "@/components/layout/MobileFieldNav";
import { MobileMenuDrawer } from "@/components/layout/MobileMenuDrawer";
import { Sidebar } from "@/components/layout/Sidebar";
import { titleForPath } from "@/lib/nav-config";
import {
  isPathAllowedForModules,
  modulesForSession,
} from "@/lib/tenant/modules";
import {
  APP_DATA_SYNC_EVENT,
  getAppDataSyncMeta,
  isRemoteAppDataEnabled,
} from "@/hooks/useAppData";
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
  const [syncError, setSyncError] = useState<string | null>(() =>
    isRemoteAppDataEnabled() ? getAppDataSyncMeta().error : null,
  );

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
    function loadMe() {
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
    }
    loadMe();
    const onFocus = () => loadMe();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);

  useEffect(() => {
    setAuditActor(user);
  }, [user]);

  useEffect(() => {
    if (!user?.tenantId || !checked) return;
    const modules = modulesForSession(user.tenantModules);
    if (!isPathAllowedForModules(pathname, modules)) {
      router.replace("/dashboard");
    }
  }, [user, pathname, checked, router]);

  useEffect(() => {
    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<{ error: string | null }>).detail;
      setSyncError(detail?.error ?? null);
    };
    window.addEventListener(APP_DATA_SYNC_EVENT, onSync);
    return () => window.removeEventListener(APP_DATA_SYNC_EVENT, onSync);
  }, []);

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
                      {user.tenantName ? (
                        <span className="ml-2 inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {user.tenantName}
                        </span>
                      ) : null}
                      <span className="ml-2.5 inline-flex items-center rounded-full border border-indigo-200/60 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800">
                        {roleBadge(user, staff)}
                      </span>
                      {user.isPlatformMaster ? (
                        <a
                          href="/select-tenant"
                          className="ml-3 text-xs font-medium text-indigo-600 hover:underline"
                        >
                          업체 전환
                        </a>
                      ) : null}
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
                {user && syncError ? (
                  <div className="mx-auto mb-4 max-w-[1600px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                    <strong>Supabase 저장 실패:</strong> {syncError}
                    <span className="mt-1 block text-xs text-red-800/90">
                      {syncError.includes("용량 초과") ||
                      syncError.includes("(413)") ? (
                        <>
                          브라우저에는 반영됐지만 Supabase에는 저장되지 않았을 수
                          있습니다. ERP는 한 번에 전체 데이터(JSON)를
                          올리므로 재고·계약·이력이 쌓이면 전송 한도에 걸릴 수
                          있습니다.
                        </>
                      ) : (
                        <>
                          화면에는 보이지만 서버 DB에는 반영되지 않았을 수
                          있습니다. Vercel 환경 변수·
                          <code className="mx-0.5">app_data</code> 테이블을
                          확인한 뒤 다시 저장해 주세요.
                        </>
                      )}
                    </span>
                  </div>
                ) : null}
                {!isRemoteAppDataEnabled() && user ? (
                  <div className="mx-auto mb-4 max-w-[1600px] rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                    현재 이 브라우저는 <strong>로컬 저장만</strong> 사용 중입니다.
                    Supabase에 쓰려면 배포 URL에서 접속하거나{" "}
                    <code className="mx-0.5">NEXT_PUBLIC_SUPABASE_URL</code> 등이
                    포함된 빌드가 필요합니다.
                  </div>
                ) : null}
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