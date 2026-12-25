"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/plan/week", label: "This week" },
  { href: "/plan/month", label: "This month" },
  { href: "/plan", label: "Plan" },
  { href: "/plan/review", label: "Review" },
  { href: "/plan/numbers", label: "Numbers" },
  { href: "/plan/years", label: "Years" },
];

export function PlanTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Plan" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${active ? "border-foreground bg-foreground text-background" : "border-line bg-card text-muted hover:text-foreground"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
