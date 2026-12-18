"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, Settings } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { invalidateAppDataCache } from "@/lib/store/storage";

type TenantSummary = {
  id: string;
  name: string;
  dataTable: string;
};

export default function SelectTenantPage() {
  const router = useRouter();
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [entering, setEntering] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isPlatform, setIsPlatform] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const meRes = await fetch("/api/auth/me");
      const me = (await meRes.json()) as {
        user?: {
          isPlatformMaster?: boolean;
          tenantName?: string;
          tenantId?: string;
          role?: string;
        };
      };
      if (!meRes.ok || !me.user) {
        router.replace("/");
        return;
      }
      if (me.user.tenantId && !me.user.isPlatformMaster) {
        const dest =
          me.user.role === "master" || me.user.role === "manager"
            ? "/dashboard"
            : "/my";
        router.replace(dest);
        return;
      }
      setIsPlatform(me.user.isPlatformMaster === true);
      const res = await fetch("/api/tenants");
      const json = (await res.json()) as {
        tenants?: TenantSummary[];
        error?: string;
      };
      if (cancelled) return;
      if (!res.ok) {
        setError(json.error ?? "업체 목록을 불러오지 못했습니다.");
        setLoading(false);
        return;
      }
      setTenants(json.tenants ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function enterTenant(tenantId: string) {
    setEntering(tenantId);
    setError("");
    try {
      const res = await fetch("/api/auth/tenant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId }),
      });
      const json = (await res.json()) as { redirect?: string; error?: string };
      if (!res.ok) {
        setError(json.error ?? "업체 진입에 실패했습니다.");
        return;
      }
      invalidateAppDataCache();
      router.push(json.redirect ?? "/dashboard");
      router.refresh();
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setEntering(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-12 text-white">
      <div className="mx-auto max-w-lg">
        <div className="mb-8 text-center">
          <Building2 className="mx-auto h-10 w-10 text-indigo-400" />
          <h1 className="mt-4 text-2xl font-semibold">업체 선택</h1>
          <p className="mt-2 text-sm text-slate-400">
            사용할 매장(업체) ERP를 선택하세요. 데이터는 업체별로 완전히
            분리되어 저장됩니다.
          </p>
        </div>

        {isPlatform ? (
          <div className="mb-6 flex justify-center">
            <Link
              href="/platform"
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-sm text-indigo-200 hover:bg-indigo-500/20"
            >
              <Settings className="h-4 w-4" />
              플랫폼 관리 (업체 추가·마스터 설정)
            </Link>
          </div>
        ) : null}

        {error ? (
          <p className="mb-4 rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
            {error}
          </p>
        ) : null}

        {loading ? (
          <p className="text-center text-sm text-slate-400">불러오는 중…</p>
        ) : tenants.length === 0 ? (
          <div className="space-y-4 text-center text-sm text-slate-400">
            <p>
              등록된 업체가 없습니다.
              {isPlatform
                ? " 플랫폼 관리에서 업체를 추가해 주세요."
                : " 관리자에게 문의하세요."}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                router.replace("/");
                router.refresh();
              }}
            >
              로그아웃 후 로그인 화면으로
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {tenants.map((t) => (
              <li
                key={t.id}
                className="rounded-2xl border border-white/10 bg-white/5 p-4"
              >
                <p className="font-medium">{t.name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  ID: {t.id} · DB: {t.dataTable}
                </p>
                <Button
                  type="button"
                  className="mt-3 w-full"
                  disabled={entering !== null}
                  onClick={() => void enterTenant(t.id)}
                >
                  {entering === t.id ? "접속 중…" : "이 업체 ERP 입장"}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-10 text-center">
          <button
            type="button"
            className="text-xs text-slate-500 underline hover:text-slate-300"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              router.replace("/");
              router.refresh();
            }}
          >
            다른 계정으로 로그인
          </button>
        </p>
      </div>
    </div>
  );
}