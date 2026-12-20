"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { fieldNavFor, pathnameMatches } from "@/lib/nav-config";
import { useSession } from "@/components/layout/AppShell";

export function MobileFieldNav() {
  const pathname = usePathname();
  const user = useSession();
  const items = user ? fieldNavFor(user) : [];

  if (items.length === 0) return null;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="현장 메뉴"
    >
      <ul className="flex h-16 items-stretch justify-around px-1">
        {items.map((item) => {
          const active = pathnameMatches(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex min-w-0 flex-1">
              <Link
                href={item.href}
                className={clsx(
                  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-medium",
                  active ? "text-indigo-600" : "text-slate-500",
                )}
              >
                <Icon
                  className={clsx(
                    "h-5 w-5",
                    active ? "text-indigo-600" : "text-slate-400",
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}