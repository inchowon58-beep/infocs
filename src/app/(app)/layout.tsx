import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";

/** 세션 로딩 중에도 페이지 세그먼트가 마운트되도록 instant 검증 제외 */
export const instant = false;

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="app-canvas flex min-h-screen items-center justify-center">
          <p className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 text-sm font-medium text-slate-600 shadow-lg">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            로딩 중…
          </p>
        </div>
      }
    >
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}