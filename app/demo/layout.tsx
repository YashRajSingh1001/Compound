import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

const LINKS = [
  { href: "/demo", label: "Today" },
  { href: "/demo/insights", label: "Insights" },
  { href: "/demo/workout", label: "Workout" },
  { href: "/demo/nutrition", label: "Nutrition" },
  { href: "/demo/money", label: "Money" },
  { href: "/demo/progress", label: "Progress" },
];

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="hidden w-[232px] shrink-0 flex-col gap-1 border-r border-line bg-card px-3 py-6 lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div className="mb-4 flex items-center gap-3 px-2">
          <span className="flex size-9 items-center justify-center rounded-[11px] bg-foreground text-lg font-bold text-background">C</span>
          <span className="text-lg font-bold tracking-tight">Compound</span>
        </div>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-[11px] px-3 py-2 text-sm text-muted hover:bg-chip hover:text-foreground">
            {l.label}
          </Link>
        ))}
        <div className="flex-1" />
        <p className="px-3 text-xs text-muted">Demo with sample data. Read-only.</p>
        <div className="flex items-center justify-between px-3 pt-3">
          <a href="https://github.com/YashRajSingh1001/Compound" className="text-xs text-muted hover:text-foreground">
            Source
          </a>
          <ThemeToggle />
        </div>
      </aside>
      <div className="sticky top-0 z-20 border-b border-line bg-card/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-3 overflow-x-auto px-4 py-2.5 text-sm">
          <span className="font-bold">Compound demo</span>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full bg-chip px-3 py-1.5 whitespace-nowrap">
              {l.label}
            </Link>
          ))}
          <ThemeToggle />
        </div>
      </div>
      <main inert className="mx-auto flex w-full max-w-lg min-w-0 flex-1 flex-col gap-5 px-4 pt-6 pb-16 lg:max-w-[1180px] lg:px-8 lg:pt-8">
        {children}
      </main>
    </div>
  );
}
