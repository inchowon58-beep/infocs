"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { StepperInput } from "@/components/ui/StepperInput";
import { useAppData } from "@/hooks/useAppData";
import { useSession } from "@/components/layout/AppShell";
import {
  PHONE_CATEGORY_LABELS,
  canRegisterPhoneCalls,
  phonesForUser,
  upsertPhoneCallEntries,
} from "@/lib/phone-calls";
import { todayISO } from "@/lib/format";
import { newId } from "@/lib/store/storage";
import type { PhoneCallDailyEntry, PhoneInquiryCategory } from "@/lib/types";

const CATEGORIES: PhoneInquiryCategory[] = [
  "sales",
  "surrender",
  "rescue_adoption",
];

function emptyRow(): Record<PhoneInquiryCategory, number> {
  return { sales: 0, surrender: 0, rescue_adoption: 0 };
}

export function PhoneCallRegister() {
  const user = useSession();
  const { data, ready, commit } = useAppData();
  const [date, setDate] = useState(todayISO());
  const [draft, setDraft] = useState<
    Record<string, Record<PhoneInquiryCategory, number>>
  >({});
  const [saved, setSaved] = useState(false);

  const phones = useMemo(() => {
    if (!data || !user) return [];
    const all = data.salesPhones ?? [];
    return phonesForUser(all, user.username, {
      includeAllForLeader: user.role === "master" || user.role === "manager",
    });
  }, [data, user]);

  useEffect(() => {
    if (!data || phones.length === 0) {
      setDraft({});
      return;
    }
    const next: Record<string, Record<PhoneInquiryCategory, number>> = {};
    for (const p of phones) {
      const row = emptyRow();
      for (const c of CATEGORIES) {
        const hit = data.phoneCallLogs.find(
          (e) => e.date === date && e.phoneId === p.id && e.category === c,
        );
        row[c] = hit?.callCount ?? 0;
      }
      next[p.id] = row;
    }
    setDraft(next);
    setSaved(false);
  }, [data, date, phones]);

  if (!user) return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  if (!ready || !data) return <p className="text-sm text-slate-500">로딩 중…</p>;

  const allowed = canRegisterPhoneCalls(
    user.role,
    data.salesPhones ?? [],
    user.username,
  );

  if (!allowed) {
    return (
      <p className="text-sm text-slate-600">
        등록된 영업 번호 담당자만 전화량을 입력할 수 있습니다. 마스터에게
        번호 배정을 요청하세요.
      </p>
    );
  }

  function setCount(
    phoneId: string,
    category: PhoneInquiryCategory,
    value: number,
  ) {
    setDraft((prev) => ({
      ...prev,
      [phoneId]: {
        ...(prev[phoneId] ?? emptyRow()),
        [category]: Math.max(0, value),
      },
    }));
    setSaved(false);
  }

  function save() {
    if (!user) return;
    const entries: PhoneCallDailyEntry[] = [];
    const now = new Date().toISOString();
    for (const p of phones) {
      const row = draft[p.id] ?? emptyRow();
      for (const c of CATEGORIES) {
        const existing = data.phoneCallLogs.find(
          (e) => e.date === date && e.phoneId === p.id && e.category === c,
        );
        entries.push({
          id: existing?.id ?? newId(),
          date,
          phoneId: p.id,
          category: c,
          callCount: row[c] ?? 0,
          registeredByUsername: user.username,
          updatedAt: now,
        });
      }
    }
    const merged = upsertPhoneCallEntries(data.phoneCallLogs ?? [], entries);
    commit({ ...data, phoneCallLogs: merged });
    setSaved(true);
  }

  return (
    <div className="space-y-4 pb-20 md:pb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <h1 className="page-heading md:block">전화량 등록</h1>
          <p className="text-sm text-slate-500">
            번호별 · 구분별(분양/파양/입양) 일 통화 수
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <Label>날짜</Label>
          <Input
            type="date"
            className="min-h-11"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>
      {saved ? (
        <p className="text-sm font-medium text-emerald-700">저장되었습니다.</p>
      ) : null}
      {phones.map((p) => (
        <Card key={p.id} className="p-4">
          <h3 className="text-base font-semibold text-slate-900">
            {p.label}
          </h3>
          <p className="text-sm text-slate-500">{p.number}</p>
          <div className="mt-4 space-y-4">
            {CATEGORIES.map((c) => (
              <StepperInput
                key={c}
                label={`${PHONE_CATEGORY_LABELS[c]} (통)`}
                value={draft[p.id]?.[c] ?? 0}
                onChange={(n) => setCount(p.id, c, n)}
              />
            ))}
          </div>
        </Card>
      ))}

      <div className="fixed bottom-16 left-0 right-0 z-30 border-t border-slate-200/90 bg-white/95 p-3 backdrop-blur-md md:static md:border-0 md:bg-transparent md:p-0">
        <Button
          type="button"
          className="min-h-12 w-full md:w-auto"
          onClick={save}
        >
          저장
        </Button>
      </div>
    </div>
  );
}