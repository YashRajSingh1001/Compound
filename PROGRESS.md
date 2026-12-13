# Loop progress (formerly Compound)

The one file for what is done and what is left. Update it whenever something changes.
Last updated: 13 Dec 2026 (evening).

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
- Claude can now log meals, water, weight, spending, income, budgets and investment holdings.
- Older pages restyled to the same system. Usage page shows what Compound costs in tokens.
- Chat can now edit and delete workouts, runs and log lines (`update_workout`, `delete_workout`, `update_log_entry`, `delete_log_entry`).
- Watch workouts live in their own table (`watch_workouts`) and only become real workouts when Yash confirms them, with his own distance and time. Only watch workouts from 13 Dec 2026 on are imported.
- Workout history cleaned on 13 Dec: only the 5 Dec run (5.04 km, 37:59) and the 11 Dec shoulders and legs session remain.
- Weekly review, Usage and strength progress pages added. Nightly reminder improved.
- Next.js upgraded 16.4.3 to 16.5.1 (clears 7 security advisories).

**Claude artifact**
- Dashboard with seven tabs: Insights, Summary, Workout, Study, Nutrition, Money, Instagram. Live from Compound.

## Left to do

### Needs Yash
- [ ] Run `supabase/migrations/0013_watch_workouts.sql` in Supabase BEFORE pushing, then push.
- [ ] (If not done) run `supabase/migrations/0012_budgets_goal.sql`.
- [ ] (old) Push the latest code and redeploy. (Nutrition and Money show in the artifact only after the push.)
- [ ] Re-paste the updated text from `docs/claude-project-instructions.md` into the Claude Project.
- [ ] Answer the watch-workout questions in chat (about 12 waiting).
- [x] Name picked: Loop. Logo: nested loops (violet ring, pink ring, yellow dot on dark).
- [ ] Look at the site on the phone and in light mode; send screenshots of anything off.
- [ ] After about 2 weeks of data, open the Usage page and decide when heavy work should run.

### Needs Claude (build)
- [ ] Phone and light-mode visual pass on every page, once screenshots arrive.
- [x] Renamed in the site, login, demo, about, privacy, manifest, icons and tool text. Repo name, connector name in Claude and env var names stay as they are.
- [ ] Screenshots for the README.
- [ ] Nutrition: food-photo logging in chat.
- [ ] Instagram: reel-level numbers, if wanted.
- [ ] Heavy-work schedule, after the usage data.

### Streaks (new)
- [x] One streak per habit instead of one green day: Study, Vocab, Journal, Check-in (daily) and Gym 3 a week, Runs 2 a week (weekly). Today and Insights read live data.
- [x] Today page moved off the old v1 data onto live data.
- [x] Gym plan card on Today, with `set_workout_plan` in chat to change it. Needs migration 0014 (run it, then the plan is seeded).

### Built overnight
- [x] Evening check-in page on live data: rate the day, see habits and what was logged.
- [x] Wins strip on Today (positive only), with streak milestones at 3, 7, 14 and 30.
- [x] To-do: "Clear the old ones" section with Drop buttons for items older than 14 days.
- [x] Photo banners on Journal, Vocab, Vision, Ideas, Watchlist, Export and To-do.
- [x] Sunday evening reminder leads with the week's wins.

### Ideas in the pipeline
- [x] Slim down: removed `get_dashboard_data` (it was only for the artifact, about 35k tokens a call).
- [x] Export page: includes the new tables.
- [x] Workout page: strength progress chart per exercise.
- [x] Nightly reminder: mentions waiting watch workouts and missing meals.
- [x] Weekly review page (wins, misses, last week against the week before, next week).
- [x] Speed: server moved to Mumbai (`bom1`), one fewer sign-in check per page, dashboard queries run in parallel.
- [ ] Speed check after deploy: open `/api/health` and read `region` and `db_ms`. If `db_ms` is still above about 300, try a different region in `vercel.json` (the Supabase region decides).
- [x] Demo mode (`/demo`): new sidebar layout, plus Insights, Workout, Nutrition and Money pages with sample data.
- [x] PWA icon redrawn in the new colours (nested loops).
- [x] Journal importer built: `npm run import:journal -- file.txt` (dry run by default). See `docs/journal-import.md`. Still needs Yash to export the old doc as .txt.
- [x] Food-photo logging: Claude reads meal photos in chat and calls `log_meal` (rule added to the Project instructions).
- [ ] First-week check: after tonight's 22:00 IST sync, confirm watch workouts from 13 Dec arrive in the waiting list (Workout page banner or `get_unconfirmed_workouts`) and nothing leaks into counts. Could not be tested yet: no watch workouts exist since 13 Dec.

### Decisions
- Claude artifact: abandoned, not deleted. Nothing updates it. Delete it from claude.ai whenever wanted.
- Groww API: not wanted. Investments come from screenshots or statements.
- Heavy work scheduling: parked until token data exists.
- Next.js security notice: it was the build warning that 16.4.3 had known vulnerabilities. Upgraded to 16.5.1; production audit is clean.

### Known limits
- Strava is dropped (its API now needs a paid subscription).
- Google Photos is dropped (the library API is restricted).
- The Claude artifact is no longer updated (Yash chose the Vercel site; the artifact is abandoned to save tokens).
- The artifact is a single column; the full sidebar layout is only on the website.

## Rules to keep
- Yash runs all git commits and pushes. No Claude co-author lines.
- No secrets in code; keys live in `.env.local` and Vercel.
- Journal text never goes to an AI model.
- Migrations only add or alter safely; Yash runs them in the Supabase SQL Editor.
- Ask before adding anything paid.

## Name ideas

Plain and short
1. Accrue (value that builds up over time)
2. Cairn (a stack of stones marking progress)
3. Kiln (where raw effort gets hardened)
4. Loom (weaving the days together)
5. Keel (steadies the boat)
6. Helm (you steer)
7. Trellis (structure that growth climbs)
8. Grove (many things growing together)
9. Mosaic (small pieces, one picture)
10. Ember (small, steady heat)
11. Kindle (start and keep the fire)
12. Ripple (small action, bigger effect)
13. Strata (layers of days)
14. Lattice (everything connected)
15. Tessera (one tile in the mosaic)
16. Orrery (a model of your solar system)
17. Meridian (your high point of the day)
18. Fathom (to understand deeply)
19. Atlas (a map of your life)
20. Tally (counting what counts)

From Sanskrit and Hindi
21. Sadhana (daily disciplined practice)
22. Abhyas (practice, repetition)
23. Sankalp (a resolve you keep)
24. Pragati (progress)
25. Dhruva (the pole star, the fixed point)
26. Vriddhi (growth, increase)
27. Dinacharya (daily routine)
28. Tapas (discipline that burns)

Descriptive
29. Daily Ledger
30. Life Ledger
31. Self Ledger
32. One Chat (everything runs through one conversation)

Top picks: Accrue, Cairn and Sadhana. Compound itself still works if none of these land.
