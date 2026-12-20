"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { sanitizeTenantId, tenantDataTableForId } from "@/lib/tenant/table-name";
import {
  DEFAULT_TENANT_MODULES,
  TenantModulesFieldset,
  modulesSummaryLabel,
} from "@/components/platform/TenantModulesFieldset";
import {
  normalizeTenantModules,
  type TenantModules,
} from "@/lib/tenant/modules";

type TenantRow = {
  id: string;
  name: string;
  dataTable: string;
  masterUsername: string;
  active: boolean;
  createdAt: string;
  enabledModules: TenantModules;
};

export default function PlatformAdminPage() {
  const router = useRouter();
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    id: "",
    name: "",
    masterUsername: "",
    masterPassword: "",
    enabledModules: { ...DEFAULT_TENANT_MODULES } as TenantModules,
  });
  const [saving, setSaving] = useState(false);
  const [editingModulesId, setEditingModulesId] = useState<string | null>(null);
  const [modulesDraft, setModulesDraft] = useState<TenantModules>({
    ...DEFAULT_TENANT_MODULES,
  });
  const [modulesSaving, setModulesSaving] = useState(false);

  async function resetTenantDemo(tenantId: string, name: string) {
    if (
      !window.confirm(
        `「${name}」의 ERP 데이터를 샘플 1건만 남기고 모두 삭제합니다.\n전화번호는 010-111-1111 로 바뀝니다. 계속할까요?`,
      )
    ) {
      return;
    }
    setMessage("");
    const res = await fetch(
      `/api/platform/tenants/${encodeURIComponent(tenantId)}/reset-demo`,
      { method: "POST" },
    );
    const json = (await res.json()) as { error?: string; message?: string };
    if (!res.ok) {
      setMessage(json.error ?? "초기화 실패");
      return;
    }
    const counts = (json as { counts?: { adoptions: number; surrenders: number } })
      .counts;
    const extra = counts
      ? ` (샘플: 분양 ${counts.adoptions}·파양 ${counts.surrenders})`
      : "";
    setMessage((json.message ?? "샘플 데이터로 초기화했습니다.") + extra);
  }

  async function loadTenants() {
    const res = await fetch("/api/platform/tenants");
    if (res.status === 403) {
      router.replace("/select-tenant");
      return;
    }
    const json = (await res.json()) as { tenants?: TenantRow[] };
    setTenants(
      (json.tenants ?? []).map((t) => ({
        ...t,
        enabledModules: normalizeTenantModules(t.enabledModules),
      })),
    );
    setLoading(false);
  }

  useEffect(() => {
    void loadTenants();
  }, [router]);

  const previewTable = form.id
    ? tenantDataTableForId(sanitizeTenantId(form.id))
    : "tm_업체id_app_data";

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/platform/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: sanitizeTenantId(form.id),
          name: form.name,
          masterUsername: form.masterUsername,
          masterPassword: form.masterPassword,
          enabledModules: form.enabledModules,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage(json.error ?? "업체 추가 실패");
        return;
      }
      setMessage("업체가 추가되었습니다. Supabase에 전용 테이블이 생성되었습니다.");
      setForm({
        id: "",
        name: "",
        masterUsername: "",
        masterPassword: "",
        enabledModules: { ...DEFAULT_TENANT_MODULES },
      });
      await loadTenants();
    } finally {
      setSaving(false);
    }
  }

  async function saveTenantModules(tenantId: string) {
    setModulesSaving(true);
    setMessage("");
    try {
      const res = await fetch(
        `/api/platform/tenants/${encodeURIComponent(tenantId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabledModules: modulesDraft }),
        },
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage(json.error ?? "사용 메뉴 저장 실패");
        return;
      }
      setMessage("사용 메뉴를 저장했습니다. 해당 업체 ERP는 새로고침하면 반영됩니다.");
      setEditingModulesId(null);
      await loadTenants();
    } finally {
      setModulesSaving(false);
    }
  }

  function startEditModules(t: TenantRow) {
    setEditingModulesId(t.id);
    setModulesDraft({ ...t.enabledModules });
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
              INFOCS 플랫폼
            </p>
            <h1 className="text-xl font-semibold text-slate-900">업체 관리</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/select-tenant">
              <Button type="button" variant="secondary" size="sm">
                업체 선택으로
              </Button>
            </Link>
            <form
              action="/api/auth/logout"
              method="post"
              onSubmit={async (ev) => {
                ev.preventDefault();
                await fetch("/api/auth/logout", { method: "POST" });
                router.replace("/");
              }}
            >
              <Button type="submit" variant="secondary" size="sm">
                로그아웃
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 p-6">
        <section className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
          <p className="text-sm text-slate-700">
            업체 간 재고·파양 이동 및 매출 정산은{" "}
            <Link
              href="/platform/transfers"
              className="font-medium text-indigo-700 underline-offset-2 hover:underline"
            >
              업체 간 이관
            </Link>
            에서 처리합니다.
          </p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">등록된 업체</h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-500">로딩 중…</p>
          ) : tenants.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">아직 업체가 없습니다.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="py-2 pr-4">업체</th>
                    <th className="py-2 pr-4">ID</th>
                    <th className="py-2 pr-4">DB 테이블</th>
                    <th className="py-2 pr-4">업체 마스터 ID</th>
                    <th className="py-2 pr-4">사용 메뉴</th>
                    <th className="py-2 pr-4">샘플 초기화</th>
                  </tr>
                </thead>
                <tbody>
                  {tenants.map((t) => (
                    <tr key={t.id} className="border-b border-slate-100">
                      <td className="py-3 pr-4 font-medium">{t.name}</td>
                      <td className="py-3 pr-4">{t.id}</td>
                      <td className="py-3 pr-4 font-mono text-xs">
                        {t.dataTable}
                      </td>
                      <td className="py-3 pr-4">{t.masterUsername}</td>
                      <td className="py-3 pr-4 max-w-xs">
                        {editingModulesId === t.id ? (
                          <div className="space-y-2">
                            <TenantModulesFieldset
                              value={modulesDraft}
                              onChange={setModulesDraft}
                              disabled={modulesSaving}
                            />
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                disabled={modulesSaving}
                                onClick={() => void saveTenantModules(t.id)}
                              >
                                저장
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => setEditingModulesId(null)}
                              >
                                취소
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <p className="text-xs text-slate-600">
                              {modulesSummaryLabel(t.enabledModules)}
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => startEditModules(t)}
                            >
                              메뉴 설정
                            </Button>
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            void resetTenantDemo(t.id, t.name)
                          }
                        >
                          샘플만 남기기
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">업체 추가</h2>
          <p className="mt-1 text-sm text-slate-600">
            업체마다 Supabase에{" "}
            <code className="rounded bg-slate-100 px-1">tm_업체id_app_data</code>{" "}
            형식의 테이블이 생성되고, 아래에서 설정한 계정이 그 업체의 ERP
            마스터가 됩니다.
          </p>
          {message ? (
            <p className="mt-4 rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-900">
              {message}
            </p>
          ) : null}
          <form onSubmit={onCreate} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <Label>업체 ID (영문 소문자)</Label>
              <Input
                value={form.id}
                onChange={(e) => setForm({ ...form, id: e.target.value })}
                placeholder="genipet"
                required
              />
              <p className="mt-1 text-xs text-slate-500">
                테이블: {previewTable}
              </p>
            </div>
            <div>
              <Label>업체명</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="지니펫 OO점"
                required
              />
            </div>
            <div>
              <Label>업체 마스터 아이디</Label>
              <Input
                value={form.masterUsername}
                onChange={(e) =>
                  setForm({ ...form, masterUsername: e.target.value })
                }
                required
              />
            </div>
            <div>
              <Label>업체 마스터 비밀번호</Label>
              <Input
                type="password"
                value={form.masterPassword}
                onChange={(e) =>
                  setForm({ ...form, masterPassword: e.target.value })
                }
                required
              />
            </div>
            <div className="sm:col-span-2">
              <TenantModulesFieldset
                value={form.enabledModules}
                onChange={(enabledModules) =>
                  setForm({ ...form, enabledModules })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? "생성 중…" : "업체 생성"}
              </Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}