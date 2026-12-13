# Compound progress

The one file for what is done and what is left. Update it whenever something changes.
Last updated: 13 Dec 2026.

## Done

**Foundation**
- Next.js site on Vercel, Supabase database, Claude connector (OAuth) with 45+ tools.
- Supabase keep-alive, so the free project doesn't pause.
- Nightly 22:45 reminder on the phone.
- Token tracking: every tool call is logged, `get_usage_report` compares it with the Claude usage %.

**Google Health (replaces Fitbit)**
- Connected and synced nightly: steps, sleep, heart rate, weight and workouts.
- Watch workouts are saved but never count until Yash confirms each one in chat.

**Website (new design: A/B on phone, C/D on laptop, light and dark)**
- Pages: Today, Insights, Summary, Workout, Study, Instagram, Nutrition, Money, Journal, Vocab, Vision, Ideas, Watchlist, To-do.
- Claude can now log meals, water, weight, spending, income and investment holdings.

**Claude artifact**
- Dashboard with Insights and Summary tabs, live from Compound.

## Left to do

### Needs Yash
- [ ] Re-paste the updated text from `docs/claude-project-instructions.md` into the Claude Project (adds Nutrition and Money).
- [ ] Answer the watch-workout questions in chat (about 12 waiting), so they count or don't.
- [ ] Pick a name and logo (shortlist: Daybook, Cadence, Orbit, Northstar, Tally).
- [ ] Tell Claude his active hours, so heavy work can be scheduled when he is least active.
- [ ] Decide whether to run `next upgrade --agent=security` (Next.js nag).
- [ ] Groww API: check the cost and whether mutual funds are included at groww.in/trade-api. Until then, send Groww screenshots or statements to Claude.
- [ ] Ask Pratyush if anything else from his Pulse repo is worth reusing (body-scan fields, food photos).
- [ ] Look at the site on the phone and in light mode, and send screenshots of anything off.

### Needs Claude (build)
- [ ] Restyle the older pages fully to the new design: Today, Journal, Vocab, Vision, Ideas, Watchlist, To-do, Check-in.
- [ ] Phone layout check: Insights, Summary and the new pages in the A/B style.
- [ ] Light mode check on every page.
- [ ] Artifact: pages for Workout, Nutrition, Money, Study and Instagram (it only has Insights and Summary).
- [ ] Artifact: show the new Nutrition and Money data once there is some.
- [ ] Gym page: nicer wording when a session has no planned reps ("0 of 0 sets").
- [ ] Money: monthly budget per category, a month-by-month view, and a statement and screenshot import checklist.
- [ ] Nutrition: weekly summary, weight goal, and food-photo logging in chat.
- [ ] Groww API integration, if the cost and fund coverage are acceptable (ask before any paid service).
- [ ] Instagram: show reel-level numbers, if Yash wants them logged.
- [ ] Token report on the site (Compound's share of daily Claude use against the 3% target, after about 2 weeks of data).
- [ ] Rename and add the logo everywhere (site, manifest, icons, artifact) once chosen.
- [ ] README for recruiters with screenshots (portfolio use).

### Known limits
- Strava is dropped (its API now needs a paid subscription).
- Google Photos is dropped (the library API is restricted).
- The artifact is a single column; the full sidebar layout is only on the website.

## Rules to keep
- Yash runs all git commits and pushes. No Claude co-author lines.
- No secrets in code; keys live in `.env.local` and Vercel.
- Journal text never goes to an AI model.
- Migrations only add or alter safely; Yash runs them in the Supabase SQL Editor.
- Ask before adding anything paid.
