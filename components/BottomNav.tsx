"use client";

import Link from "next/link";
import { LogoMark } from "./Logo";
import { usePathname } from "next/navigation";
import { NAV, NAV2 } from "@/lib/nav";
import { ThemeToggle } from "./ThemeToggle";

const GROUPS = [
  { title: null, items: [NAV.today, NAV2.insights, NAV2.summary, NAV2.review] },
  { title: "Track", items: [NAV2.workout, NAV2.nutrition, NAV2.money, NAV2.study, NAV2.instagram] },
  { title: "Notes", items: [NAV.journal, NAV.vocab, NAV.vision, NAV.ideas, NAV.watchlist, NAV.todo, NAV.checkIn, NAV2.usage] },
];
const TABS = [NAV.today, NAV2.insights, NAV2.summary, NAV2.workout, NAV.more];
const UNDER_MORE = [
  "/more",
  NAV2.nutrition.href,
  NAV2.money.href,
  NAV2.study.href,
  NAV2.instagram.href,
  NAV.journal.href,
  NAV.vocab.href,
  NAV.vision.href,
  NAV.ideas.href,
  NAV.watchlist.href,
  NAV.todo.href,
  NAV.checkIn.href,
  NAV2.usage.href,
  NAV2.review.href,
  "/export",
];

export function NavIcon({ d, className = "size-[22px]" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function SideRail() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-line bg-card px-3 py-6 lg:flex">
      <Link href="/" className="mb-4 flex items-center gap-3 px-2">
        <LogoMark />
        <span className="text-lg font-bold tracking-tight">Loop</span>
      </Link>
      {GROUPS.map((group, i) => (
        <div key={i} className="flex flex-col gap-0.5">
          {group.title && <div className="px-3 pt-5 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{group.title}</div>}
          {group.items.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-3 rounded-[11px] px-3 py-2 text-sm transition ${
                  active ? "border-2 border-ink bg-sun font-extrabold text-[#1B1530] shadow-[2px_2px_0_var(--shadow-ink)]" : "border-2 border-transparent font-semibold text-muted hover:bg-chip hover:text-foreground"
                }`}
              >
                <NavIcon d={link.icon} className="size-[18px]" />
                {link.label}
              </Link>
            );
          })}
        </div>
      ))}
      <div className="flex-1" />
      <div className="flex items-center justify-between px-2 pt-4">
        <span className="text-xs text-muted">Light or dark</span>
        <ThemeToggle />
      </div>
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-10 rounded-[22px] border border-line bg-card shadow-[0_12px_30px_rgba(13,14,16,0.14)] lg:hidden">
      <div className="mx-auto flex max-w-lg">
        {TABS.map((link) => {
          const active = link === NAV.more ? UNDER_MORE.includes(pathname) : pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex flex-1 flex-col items-center gap-1 py-3 text-[11px] transition ${active ? "font-extrabold text-accent" : "font-semibold text-muted"}`}
            >
              <NavIcon d={link.icon} />
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
