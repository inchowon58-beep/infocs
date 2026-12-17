"use client";

import { clsx } from "clsx";
import { X } from "lucide-react";
import { Button } from "./Button";

export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal
        className={clsx(
          "flex max-h-[92dvh] w-full flex-col overflow-hidden border border-white/20 bg-white shadow-2xl shadow-slate-900/20",
          "rounded-t-2xl sm:max-h-[90vh] sm:rounded-2xl",
          wide ? "sm:max-w-5xl" : "sm:max-w-lg",
        )}
      >
        <div className="no-print flex shrink-0 items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-5 py-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <h3 className="text-base font-semibold tracking-tight text-slate-900">
            {title}
          </h3>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={onClose}
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}