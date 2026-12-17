import { clsx } from "clsx";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md";
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: Props) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center rounded-lg font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2.5 text-sm",
        variant === "primary" &&
          "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25 hover:bg-indigo-500 hover:shadow-md hover:shadow-indigo-600/20 active:scale-[0.98]",
        variant === "secondary" &&
          "border border-slate-200/90 bg-white text-slate-800 shadow-sm hover:border-slate-300 hover:bg-slate-50",
        variant === "ghost" &&
          "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
        variant === "danger" &&
          "bg-rose-600 text-white shadow-sm hover:bg-rose-500 active:scale-[0.98]",
        className,
      )}
      {...props}
    />
  );
}