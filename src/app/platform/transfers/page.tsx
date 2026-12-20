"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { InterTenantTransferManager } from "@/components/transfers/InterTenantTransferManager";

export default function PlatformTransfersPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-6">
      <Link
        href="/platform"
        className="inline-flex items-center text-sm text-slate-600 hover:text-slate-900"
      >
        <ChevronLeft className="mr-0.5 h-4 w-4" />
        플랫폼 관리
      </Link>
      <InterTenantTransferManager platformMode />
    </div>
  );
}