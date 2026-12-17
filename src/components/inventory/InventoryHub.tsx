"use client";

import Link from "next/link";
import { Cat, Dog, HeartCrack, Warehouse } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { useAppData } from "@/hooks/useAppData";

const categories = [
  {
    href: "/inventory/dog",
    title: "강아지",
    description: "입고·보유 중인 강아지 개체 재고",
    icon: Dog,
    accent: "border-l-blue-600",
  },
  {
    href: "/inventory/cat",
    title: "고양이",
    description: "입고·보유 중인 고양이 개체 재고",
    icon: Cat,
    accent: "border-l-violet-600",
  },
  {
    href: "/inventory/surrender",
    title: "파양견",
    description: "파양 접수·보호 중인 개체",
    icon: HeartCrack,
    accent: "border-l-amber-600",
  },
] as const;

export function InventoryHub() {
  const { data, ready } = useAppData();

  const counts = {
    dog:
      data?.adoptions.filter((a) => a.species === "dog" && !a.saleDate)
        .length ?? 0,
    cat:
      data?.adoptions.filter((a) => a.species === "cat" && !a.saleDate)
        .length ?? 0,
    surrender:
      data?.surrenders.filter((s) => s.status !== "재입양 완료").length ?? 0,
  };

  const countFor = (href: string) => {
    if (href.includes("/dog")) return counts.dog;
    if (href.includes("/cat")) return counts.cat;
    return counts.surrender;
  };

  if (!ready || !data) {
    return <p className="text-sm text-slate-500">로딩 중…</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-heading">재고 관리</h1>
        <p className="mt-1 text-sm text-slate-500">
          강아지 · 고양이 · 파양견 구분별 보유 현황 조회 및 입고 등록
        </p>
      </div>
      <Link href="/inventory/suppliers" className="block">
        <Card className="border-l-4 border-l-emerald-600 p-5 transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between">
            <Warehouse className="h-8 w-8 text-slate-700" />
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              입고처 {(data.intakeSuppliers ?? []).length}곳
            </span>
          </div>
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            입고처 관리
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            경매장·입고처 주소·연락처·경매 요일 — 재고 등록 시 자동 입력
          </p>
          <p className="mt-3 text-xs font-medium text-emerald-700">
            클릭하여 관리 →
          </p>
        </Card>
      </Link>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => {
          const Icon = c.icon;
          const n = countFor(c.href);
          return (
            <Link key={c.href} href={c.href} className="block">
              <Card
                className={`border-l-4 p-5 transition-shadow hover:shadow-md ${c.accent}`}
              >
                <div className="flex items-start justify-between">
                  <Icon className="h-8 w-8 text-slate-700" />
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    보유 {n}마리
                  </span>
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  {c.title}
                </h2>
                <p className="mt-1 text-sm text-slate-500">{c.description}</p>
                <p className="mt-3 text-xs font-medium text-blue-700">
                  클릭하여 목록 · 등록 →
                </p>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}