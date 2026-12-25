"use client";

import Link from "next/link";
import { LogoMark } from "./Logo";
import { usePathname } from "next/navigation";
import { NAV, NAV2, PLAN_NAV } from "@/lib/nav";
import { ThemeToggle } from "./ThemeToggle";

const GROUPS = [
  { title: null, items: [NAV.today, NAV2.insights, NAV2.summary, NAV2.review] },
  { title: "Plan", items: [PLAN_NAV.week, PLAN_NAV.month, PLAN_NAV.plan, PLAN_NAV.review, PLAN_NAV.numbers, PLAN_NAV.years] },
  { title: "Track", items: [NAV2.workout, NAV2.nutrition, NAV2.money, NAV2.study, NAV2.instagram] },
  { title: "Notes", items: [NAV.journal, NAV.vocab, NAV.vision, NAV.ideas, NAV.watchlist, NAV.todo, NAV.checkIn, NAV2.usage] },
];
const TABS = [NAV.today, PLAN_NAV.week, NAV2.insights, NAV2.workout, NAV.more];
const UNDER_MORE = [
  "/more",
  PLAN_NAV.month.href,
  PLAN_NAV.plan.href,
  PLAN_NAV.review.href,
  PLAN_NAV.numbers.href,
  PLAN_NAV.years.href,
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

export function SideRail({ footer, date }: { footer?: React.ReactNode; date?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="sticky top-0 hidden h-dvh w-[224px] shrink-0 flex-col gap-1 overflow-y-auto bg-[#1B1B1A] px-3.5 py-7 text-[#F5F1FF] lg:flex">
      <Link href="/" className="mb-4 flex items-center gap-3 px-2.5">
        <LogoMark />
        <span>
          <span className="block text-[22px] leading-none font-extrabold tracking-tight">Loop</span>
          {date && <span className="mt-1 block text-xs text-white/60">{date}</span>}
        </span>
      </Link>
      {GROUPS.map((group, i) => (
        <div key={i} className="flex flex-col gap-0.5">
          {group.title && <div className="px-3 pt-5 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-white/45 uppercase">{group.title}</div>}
          {group.items.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px] transition ${
                  active ? "bg-[#F6F3EC] font-bold text-[#1B1B1A]" : "font-medium text-white/75 hover:bg-white/10 hover:text-white"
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
      {footer && <div className="pt-4">{footer}</div>}
      <div className="flex items-center justify-between px-2 pt-4">
        <span className="text-xs text-white/55">Light or dark</span>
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
