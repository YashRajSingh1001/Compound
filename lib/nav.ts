export const NAV = {
  today: { href: "/", label: "Today", icon: "M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1Z" },
  todo: { href: "/todo", label: "To-do", icon: "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" },
  journal: { href: "/journal", label: "Journal", icon: "M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 7h6M8 11h6M8 15h4" },
  vocab: { href: "/vocab", label: "Vocab", icon: "M4 18 8.5 6h1L14 18M5.5 14h7M19.5 10v8M17 10.5a2.5 2.5 0 1 1 0 5" },
  watchlist: { href: "/watchlist", label: "Watchlist", icon: "M3 6h18v12H3zM10 9.5v5l4-2.5z" },
  ideas: {
    href: "/ideas",
    label: "Ideas",
    icon: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z",
  },
  vision: {
    href: "/vision",
    label: "Vision",
    icon: "M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  },
  progress: { href: "/progress", label: "Progress", icon: "M4 19h16M7 16v-5M12 16V8M17 16v-8" },
  checkIn: {
    href: "/check-in",
    label: "Check-in",
    icon: "M9 3h6v3H9zM7 4.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-1M9 13.5l2 2 4-4",
  },
  more: { href: "/more", label: "More", icon: "M5 12h.01M12 12h.01M19 12h.01" },
};

export const NAV2 = {
  insights: { href: "/insights", label: "Insights", icon: "M4 19h16M7 15l3-4 3 3 4-6" },
  summary: { href: "/summary", label: "Summary", icon: "M4 5h6v14H4zM14 5h6v8h-6z" },
  workout: { href: "/workout", label: "Workout", icon: "M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12" },
  nutrition: { href: "/nutrition", label: "Nutrition", icon: "M12 4c1.5 2 5 3 5 8a5 5 0 01-10 0c0-5 3.5-6 5-8zM12 4V2" },
  money: { href: "/money", label: "Money", icon: "M3 7h18v10H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM6.5 12h.01M17.5 12h.01" },
  study: { href: "/study", label: "Study", icon: "M3 9l9-5 9 5-9 5zM7 11.5V16c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4.5" },
  review: { href: "/review", label: "Weekly review", icon: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" },
  usage: { href: "/usage", label: "Usage", icon: "M5 20V10M12 20V4M19 20v-7" },
  instagram: { href: "/instagram", label: "Instagram", icon: "M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM17 7.5h.01" },
};

export const PLAN_NAV = {
  week: { href: "/plan/week", label: "This week", icon: "M4 5h16v15H4zM4 9h16M9 3v4M15 3v4" },
  month: { href: "/plan/month", label: "This month", icon: "M4 5h16v15H4zM4 9h16M8 13h2M12 13h2M16 13h2M8 16h2M12 16h2" },
  plan: { href: "/plan", label: "Plan", icon: "M12 3v4M12 17v4M3 12h4M17 12h4M12 7a5 5 0 100 10 5 5 0 000-10z" },
  review: { href: "/plan/review", label: "Month review", icon: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" },
  numbers: { href: "/plan/numbers", label: "Numbers", icon: "M4 19h16M7 16v-5M12 16V8M17 16v-8" },
  years: { href: "/plan/years", label: "Years", icon: "M5 4h14v4H5zM5 10h14v10H5zM9 14h6" },
};

export const checkInHref = (date: string, today: string) => (date === today ? "/check-in" : `/check-in?date=${date}`);
