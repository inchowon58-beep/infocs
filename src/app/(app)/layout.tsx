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
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          로딩 중…
        </div>
      }
    >
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}