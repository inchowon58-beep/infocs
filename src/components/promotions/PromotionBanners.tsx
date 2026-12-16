"use client";

import { Radio, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { activePromotionBanners } from "@/lib/promotions";
import type { AppData, PromotionRecord } from "@/lib/types";

function PromoIcon({ promo }: { promo: PromotionRecord }) {
  const Icon = promo.monthlyBonusAmount > 0 ? Sparkles : Radio;
  return (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/25">
      <Icon className="h-5 w-5 animate-pulse text-white" aria-hidden />
      <span className="absolute inset-0 animate-ping rounded-full bg-white/20 opacity-75" />
    </span>
  );
}

export function PromotionBanners({ data }: { data: AppData }) {
  const banners = useMemo(() => activePromotionBanners(data), [data]);
  const [popup, setPopup] = useState<PromotionRecord | null>(null);

  if (banners.length === 0) return null;

  return (
    <section aria-label="진행 중 프로모션">
      <h2 className="mb-2 text-sm font-semibold text-slate-800">
        진행 중 프로모션
      </h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {banners.map((p) => (
          <button
            key={p.id}
            type="button"
            className="flex items-center gap-3 rounded-lg border border-indigo-200 bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-2.5 text-left text-white shadow-sm transition hover:brightness-110"
            onClick={() => setPopup(p)}
          >
            <PromoIcon promo={p} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {p.title}
              </span>
              <span className="block truncate text-xs text-blue-100">
                {p.bannerText}
              </span>
            </span>
            <span className="shrink-0 text-[10px] text-blue-100">보기</span>
          </button>
        ))}
      </div>

      <Modal
        open={popup !== null}
        title={popup?.title ?? "프로모션"}
        onClose={() => setPopup(null)}
        wide
      >
        {popup ? (
          <div className="space-y-3 text-sm text-slate-700">
            <p className="rounded-md bg-blue-50 px-3 py-2 text-blue-900">
              {popup.bannerText}
            </p>
            <p className="whitespace-pre-line leading-relaxed">{popup.body}</p>
            <p className="text-xs text-slate-500">
              기간: {popup.startDate} ~ {popup.endDate}
            </p>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}