"use client";

import { useMemo, useState } from "react";
import { useListPagination } from "@/hooks/useListPagination";
import { ListPaginationBar } from "@/components/ui/ListPagination";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { LIVE_BROADCAST_MONTHLY_PROMO_ID } from "@/lib/default-promotions";
import {
  hasLiveBroadcastMonthlyBonus,
} from "@/lib/promotions";
import { formatCurrency } from "@/lib/format";
import { newId } from "@/lib/store/storage";
import type {
  AppData,
  LiveBroadcastMonthlyBonus,
  PromotionKind,
  PromotionRecord,
} from "@/lib/types";

const blankPromo = (): PromotionRecord => ({
  id: "",
  title: "",
  bannerText: "",
  body: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  isActive: true,
  kind: "general",
  extraIncentivePercent: 0,
  monthlyBonusAmount: 0,
  sortOrder: 0,
});

export function PromotionAdmin({
  data,
  commit,
  year,
  month,
}: {
  data: AppData;
  commit: (next: AppData) => void;
  year: number;
  month: number;
}) {
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<PromotionRecord>(blankPromo);

  const promotions = useMemo(
    () =>
      [...(data.promotions ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [data.promotions],
  );
  const listPagination = useListPagination(promotions);
  const employees = data.employees.filter((e) => e.isActive && e.role === "employee");
  const liveMonthlyPromo =
    promotions.find((p) => p.id === LIVE_BROADCAST_MONTHLY_PROMO_ID) ??
    promotions.find(
      (p) => p.kind === "live_broadcast" && p.monthlyBonusAmount > 0,
    );

  function savePromo() {
    const next = { ...form };
    if (!next.id) next.id = newId();
    const list = [...(data.promotions ?? [])];
    const idx = list.findIndex((p) => p.id === next.id);
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    commit({ ...data, promotions: list });
    setModal(false);
  }

  function removePromo(id: string) {
    if (!confirm("이 프로모션을 삭제할까요?")) return;
    commit({
      ...data,
      promotions: (data.promotions ?? []).filter((p) => p.id !== id),
      liveBroadcastMonthlyBonuses: (
        data.liveBroadcastMonthlyBonuses ?? []
      ).filter((b) => b.promotionId !== id),
    });
  }

  function toggleMonthlyBonus(username: string) {
    if (!liveMonthlyPromo) return;
    const bonuses = [...(data.liveBroadcastMonthlyBonuses ?? [])];
    const existing = bonuses.find(
      (b) =>
        b.promotionId === liveMonthlyPromo.id &&
        b.employeeUsername === username &&
        b.year === year &&
        b.month === month,
    );
    if (existing) {
      commit({
        ...data,
        liveBroadcastMonthlyBonuses: bonuses.filter((b) => b.id !== existing.id),
      });
      return;
    }
    const row: LiveBroadcastMonthlyBonus = {
      id: newId(),
      promotionId: liveMonthlyPromo.id,
      employeeUsername: username,
      year,
      month,
      amount: liveMonthlyPromo.monthlyBonusAmount,
      note: "월간 라이브방송 유지 충족",
    };
    commit({ ...data, liveBroadcastMonthlyBonuses: [...bonuses, row] });
  }

  return (
    <Card className="p-4">
      <CardHeader
        title="프로모션 관리"
        action={
          <Button
            size="sm"
            type="button"
            onClick={() => {
              setForm({ ...blankPromo(), id: newId() });
              setModal(true);
            }}
          >
            프로모션 등록
          </Button>
        }
      />
      <p className="mt-1 text-xs text-slate-500">
        활성 기간의 프로모션은 대시보드 상단 배너에 표시됩니다.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="data-table min-w-full text-sm">
          <thead>
            <tr>
              <th>상태</th>
              <th>제목</th>
              <th>기간</th>
              <th>추가 인센</th>
              <th>월간 보너스</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {listPagination.pagedItems.map((p) => (
              <tr key={p.id}>
                <td>{p.isActive ? "진행" : "중지"}</td>
                <td className="max-w-xs truncate">{p.title}</td>
                <td className="whitespace-nowrap text-xs">
                  {p.startDate} ~ {p.endDate}
                </td>
                <td>
                  {p.extraIncentivePercent > 0
                    ? `+${p.extraIncentivePercent}%p`
                    : "-"}
                </td>
                <td>
                  {p.monthlyBonusAmount > 0
                    ? formatCurrency(p.monthlyBonusAmount)
                    : "-"}
                </td>
                <td>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => {
                      setForm({ ...p });
                      setModal(true);
                    }}
                  >
                    수정
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-1 text-red-600"
                    type="button"
                    onClick={() => removePromo(p.id)}
                  >
                    삭제
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ListPaginationBar pagination={listPagination} />
      </div>

      {liveMonthlyPromo && liveMonthlyPromo.monthlyBonusAmount > 0 ? (
        <div className="mt-6 border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold">
            {year}년 {month}월 · 라이브방송 월간 유지 보너스 (
            {formatCurrency(liveMonthlyPromo.monthlyBonusAmount)})
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            근무일마다 1시간 이상 방송 충족 직원만 체크하세요.
          </p>
          <ul className="mt-2 space-y-1">
            {employees.map((e) => {
              const on = hasLiveBroadcastMonthlyBonus(
                data,
                e.username,
                year,
                month,
                liveMonthlyPromo.id,
              );
              return (
                <li key={e.username}>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggleMonthlyBonus(e.username)}
                    />
                    {e.name} ({e.username})
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <Modal
        open={modal}
        title="프로모션"
        onClose={() => setModal(false)}
        wide
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>제목</Label>
            <Input
              value={form.title}
              onChange={(ev) => setForm({ ...form, title: ev.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>배너 문구 (한 줄)</Label>
            <Input
              value={form.bannerText}
              onChange={(ev) =>
                setForm({ ...form, bannerText: ev.target.value })
              }
            />
          </div>
          <div className="sm:col-span-2">
            <Label>상세 안내</Label>
            <Textarea
              rows={6}
              value={form.body}
              onChange={(ev) => setForm({ ...form, body: ev.target.value })}
            />
          </div>
          <div>
            <Label>시작일</Label>
            <Input
              type="date"
              value={form.startDate}
              onChange={(ev) =>
                setForm({ ...form, startDate: ev.target.value })
              }
            />
          </div>
          <div>
            <Label>종료일</Label>
            <Input
              type="date"
              value={form.endDate}
              onChange={(ev) => setForm({ ...form, endDate: ev.target.value })}
            />
          </div>
          <div>
            <Label>유형</Label>
            <Select
              value={form.kind}
              onChange={(ev) =>
                setForm({
                  ...form,
                  kind: ev.target.value as PromotionKind,
                })
              }
            >
              <option value="general">일반 안내</option>
              <option value="live_broadcast">라이브방송</option>
            </Select>
          </div>
          <div>
            <Label>표시 순서</Label>
            <Input
              type="number"
              value={form.sortOrder}
              onChange={(ev) =>
                setForm({ ...form, sortOrder: Number(ev.target.value) })
              }
            />
          </div>
          {form.kind === "live_broadcast" ? (
            <>
              <div>
                <Label>추가 인센 (%p)</Label>
                <Input
                  type="number"
                  value={form.extraIncentivePercent || ""}
                  onChange={(ev) =>
                    setForm({
                      ...form,
                      extraIncentivePercent: Number(ev.target.value),
                    })
                  }
                />
              </div>
              <div>
                <Label>월간 보너스 (원)</Label>
                <Input
                  type="number"
                  value={form.monthlyBonusAmount || ""}
                  onChange={(ev) =>
                    setForm({
                      ...form,
                      monthlyBonusAmount: Number(ev.target.value),
                    })
                  }
                />
              </div>
            </>
          ) : null}
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(ev) =>
                setForm({ ...form, isActive: ev.target.checked })
              }
            />
            진행 중 (배너 표시)
          </label>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            type="button"
            onClick={() => setModal(false)}
          >
            취소
          </Button>
          <Button type="button" onClick={savePromo}>
            저장
          </Button>
        </div>
      </Modal>
    </Card>
  );
}