import Link from "next/link";
import { NavIcon } from "@/components/BottomNav";
import { NAV, NAV2, PLAN_NAV } from "@/lib/nav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { signOut } from "@/app/login/actions";

const ITEMS = [
  { ...PLAN_NAV.month, sub: "Score, stake and what counts" },
  { ...PLAN_NAV.plan, sub: "The year: goal, pillars and sprints" },
  { ...PLAN_NAV.review, sub: "Month-end review with Claude" },
  { ...PLAN_NAV.numbers, sub: "Followers, money, lifts over time" },
  { ...PLAN_NAV.years, sub: "Every year, what was achieved" },
  { ...NAV2.nutrition, sub: "Meals, macros and water" },
  { ...NAV2.money, sub: "Spending, income and investments" },
  { ...NAV2.study, sub: "Courses, study time and targets" },
  { ...NAV2.instagram, sub: "Followers, posts and reels" },
  { ...NAV.journal, sub: "One entry a day" },
  { ...NAV.vocab, sub: "Today's words and recall test" },
  { ...NAV.vision, sub: "Your goals in pictures" },
  { ...NAV.ideas, sub: "Every idea, and why it came up" },
  { ...NAV.watchlist, sub: "Things to watch, read or hear" },
  { ...NAV.todo, sub: "Open to-dos and the finished log" },
  { ...NAV.checkIn, sub: "Log or fix any day" },
  { ...NAV2.review, sub: "Last week: wins, misses, what next" },
  { ...NAV2.usage, sub: "What Loop costs in Claude tokens" },
  { href: "/export", label: "Export data", icon: "M12 4v11M7 10l5 5 5-5M5 20h14", sub: "Download everything as JSON or CSV" },
];

/** Phone-only menu for the pages that don't fit in the tab bar. */
export default function MorePage() {
  return (
    <>
      <header className="flex items-end justify-between">
        <h1 className="font-bold text-3xl tracking-tight">More</h1>
        <ThemeToggle />
      </header>
      <nav className="flex flex-col overflow-hidden rounded-[20px] border border-line bg-card">
        {ITEMS.map((item) => (
          <Link key={item.href} href={item.href} className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-b-0">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <NavIcon d={item.icon} className="size-5" />
            </span>
            <span className="flex flex-1 flex-col">
              <span className="font-medium">{item.label}</span>
              <span className="text-sm text-muted">{item.sub}</span>
            </span>
            <span className="text-muted" aria-hidden>
              ›
            </span>
          </Link>
        ))}
      </nav>
      <form action={signOut} className="flex justify-center">
        <button className="text-sm text-muted hover:text-foreground">Sign out</button>
      </form>
    </>
  );
}
