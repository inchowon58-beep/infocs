"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import type { SessionUser } from "@/lib/types";

const SessionContext = createContext<SessionUser | null>(null);

export function useSession(): SessionUser | null {
  return useContext(SessionContext);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checked, setChecked] = useState(false);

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
        setUser(json.user);
        setChecked(true);
      })
      .catch(() => {
        if (!cancelled) router.replace("/");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <SessionContext.Provider value={user}>
      <div className="relative flex min-h-screen">
        {user ? (
          <Sidebar user={user} />
        ) : (
          <aside className="w-56 shrink-0 border-r border-slate-200 bg-slate-50" />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {user ? (
            <header className="flex h-12 items-center border-b border-slate-200 bg-white px-6">
              <p className="text-sm text-slate-600">
                로그인:{" "}
                <span className="font-medium text-slate-900">{user.name}</span>
                <span className="text-slate-400"> · {user.username}</span>
              </p>
            </header>
          ) : null}
          <main className="relative flex-1 overflow-auto p-6">{children}</main>
        </div>
        {!user && checked === false ? (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-50/85">
            <p className="pointer-events-auto text-sm text-slate-500">
              세션 확인 중…
            </p>
          </div>
        ) : null}
      </div>
    </SessionContext.Provider>
  );
}