import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const user = process.env.COMPOUND_USER_ID;
if (!url || !key || !user) {
  console.log("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or COMPOUND_USER_ID in .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const must = (r) => {
  if (r.error) {
    console.log("FAILED:", r.error.message);
    process.exit(1);
  }
  return r;
};
const up = async (table, rows, onConflict) => must(await db.from(table).upsert(rows.map((r) => ({ user_id: user, ...r })), { onConflict }));

const Y = 2027;
await up("plan_year", [{ year: Y, centre_goal: "By 23 June 2027: a senior role (promoted or switched), 5,000 followers, the fittest and most disciplined version of me, and the path abroad open: by mid-May, about 1,700 applications sent, about 510 of them abroad.", notes: "Reviewed on the last day of every month." }], "user_id,year");

const pillars = [
  ["Career", [
    ["Write the promotion case (wins and numbers)", "2027-02-15"],
    ["Talk to your manager about promotion criteria", "2027-02-28"],
    ["Update the Indian resume and LinkedIn", "2027-01-10"],
    ["Put together separate resumes for the UK and Singapore, since their formats differ from India's. Timeline to be decided", null],
    ["Decision point: promoted or not, weighed against any offers in hand", "2027-03-31"],
    ["Applications: 50 a week from the week of 11 Jan until the exam, then 100 a week (India, UK, Singapore), counted in each weekly review", null, "weekly"],
    ["Reach out to 4 people a week on LinkedIn, starting with Gurjote about UK roles", null, "weekly"],
    ["Research UK and Singapore visa and salary rules", "2027-02-28"],
    ["If switching: offers by mid-May, resign by about 23 May (30-day notice)", "2027-05-23"],
  ]],
  ["Upskilling and projects", [
    ["Databricks GenAI exam", "2027-01-15"],
    ["Finish the agentic AI course (Udemy, from scratch)", "2027-02-28"],
    ["Finish the production RAG series and Production Track and ship one end-to-end project", "2027-03-31"],
    ["Adtech measurement deep-dive (MMM, Bayesian vs frequentist, geo holdout) and one note at work", "2027-02-28"],
    ["Engineering basics inside real projects: Docker, FastAPI, SQL, tests", null, "ongoing"],
    ["Three portfolio projects, each with a README and a LinkedIn and Instagram post: ReadKernel and Instant DM wrapped up by 31 Jan, a third picked by 31 Jan and built by 31 Mar", "2027-03-31"],
    ["One research paper or engineering blog a week", null, "weekly"],
    ["Mock interviews and system design practice from March", "2027-03-01"],
  ]],
  ["Audience and network", [
    ["Content pipeline live: a weekly batch day for scripting, shooting and editing, plus a fixed posting schedule (4 reels a week)", "2027-01-15"],
    ["Comment-to-DM call to action on every reel", null, "every reel"],
    ["Hit the follower milestones: 1,000 by Feb, 2,000 by Mar, 3,000 by Apr, 4,000 by May, 5,000 by 23 Jun", "2027-06-23"],
    ["2 to 3 LinkedIn posts a month about projects", null, "monthly"],
    ["15 minutes a day on X and tech news, following AI startups", null, "daily"],
    ["One Substack article a week, with a video version where it fits", null, "weekly"],
    ["Go to one meetup a month", null, "monthly"],
    ["Weekly look at reach and posts; double down on the best format", null, "weekly"],
  ]],
  ["Money and investments", [
    ["Net-worth baseline sheet (23.4 lakh on 24 Dec)", "2027-01-05"],
    ["Track monthly spend and savings rate", null, "monthly"],
    ["Build the 5 lakh accessible fund", "2027-05-31"],
    ["Choose where the fund sits (liquid, short-term debt, FD) after research", "2027-01-31"],
    ["Options and swing trading: learn on paper first, with written rules and a trade journal, for 3 months before any real money", null, "3 months"],
    ["Real estate research note: loans, plot vs house, down payment, local market", "2027-03-31"],
    ["Monthly money review on the 1st", null, "monthly"],
    ["Insurance research: term, life and health cover. You have one health plan through your office, so find out whether you need a separate one", "2027-02-28"],
  ]],
  ["Agency and income", [
    ["Partner criteria written down: skills, weekly hours and how profit is split, before you look for anyone", "2027-01-31"],
    ["Finalize the two agreed points and deliver what the IASH client wants", "2027-02-15"],
    ["UK football client: follow up", "2027-01-15"],
    ["almost.adults: aim for 5 million views, then decide what to do with it", "2027-03-31"],
    ["Scoping: write down what this business could be, who it is for and how clients would find it without coming through you", "2027-01-31"],
    ["Scoping: work it out yourself first, then look for the right partner to build it with. No outreach targets for now", null],
    ["Scoping: talk it through with close friends who might fit as partners, with no commitments yet", null],
    ["One offer written down: a single service with its deliverables, timeline and price, explainable in two sentences", "2027-02-28"],
  ]],
  ["Body and adventure", [
    ["Minimum each week: 2 runs and 3 gym days. Target 4 gym days: strength and joints first, with a simple progressive programme", null, "weekly"],
    ["10K time trial in Feb, then a 10K race for a PR by May", "2027-05-31"],
    ["Pick a 2027 half marathon by March; one long run a week", "2027-03-31"],
    ["Start the full marathon plan around Sept or Oct for Tata Mumbai Marathon, Jan 2028", "2027-09-30"],
    ["Health check-up, including the joint pain; 7 hours of sleep; a simple diet plan with protein and water targets", "2027-02-28"],
    ["One trek near Bangalore (south) and one good trip every quarter: 4 of each in the year", null, "quarterly"],
    ["Gym targets: log baseline lifts (bicep curl, bench, squat, deadlift) in week 1, then add weight every month", "2027-01-10"],
    ["Plan the year's treks and trips: dates, leave days and a travel budget", "2027-01-31"],
  ]],
  ["Reading, speaking and music", [
    ["2 books a month, 24 in the year; choose January's two by 1 Jan", "2027-01-01", "monthly"],
    ["20 pages every night; a one-line takeaway per book saved in Loop, and each book turned into a post", null, "daily"],
    ["Record one unscripted 2-minute talk a week", null, "weekly"],
    ["Join a speaking group by March; give one talk (work or meetup) by June", "2027-06-30"],
    ["Ukulele: 15 to 20 minutes every day", null, "daily"],
    ["First full song on ukulele by March: Chand Baliyan", "2027-03-31"],
    ["Singing: shoot 2 videos a month, for yourself, not for posting", null, "monthly"],
    ["Explore music: choose the next song to learn after Chand Baliyan, a new song each quarter", null, "quarterly"],
  ]],
  ["Systems and habits", [
    ["Fixed wake-up time: 7:15 for two weeks, then earlier", null, "ongoing"],
    ["5-minute night check-in, every day", null, "daily"],
    ["Sunday weekly review, 20 minutes", null, "weekly"],
    ["Monthly sprint review on the last day of each month, with the project register", null, "monthly"],
    ["Stake live from mid-January (see the stake rules)", "2027-01-15"],
    ["Loop finalized with the plan and monthly review pages, then left alone", "2027-01-10"],
    ["Daily habits tracked at the night check-in: 20 pages, 15 to 20 minutes of ukulele, gym or run when due", null, "daily"],
    ["One full rest block a week: a fixed stretch with no work, content or planning", null, "weekly"],
  ]],
];
const pillarRows = pillars.map(([name], i) => ({ id: `y${Y}-p${i + 1}`, year: Y, position: i + 1, name }));
await up("plan_pillar", pillarRows, "user_id,id");
const actionRows = pillars.flatMap(([, acts], i) => acts.map(([text, due, rec], j) => ({ id: `y${Y}-p${i + 1}-a${j + 1}`, pillar_id: `y${Y}-p${i + 1}`, position: j + 1, text, due_date: due ?? null, recurrence: rec ?? null })));
await up("plan_action", actionRows, "user_id,id");

const months = [
  [1, "Foundations", "2027-01-31", "Baselines: net worth, 10K time, followers, spend, gym lifts\nIndian resume and LinkedIn refreshed by 10 Jan; UK and Singapore resumes once you set a date\nDatabricks exam, 15 Jan\nApplications start: 50 in the exam week of 11 Jan, then 100 a week\nFinish the neural networks series\nPlan the year's treks and trips\nStart daily ukulele and one Substack article a week\nReadKernel and Instant DM wrapped up by 31 Jan\nPick the third portfolio project by 31 Jan\nFollow up with the UK football client in mid-January\nPartner criteria for the agency idea written down\nStake rule goes live from mid-January"],
  [2, "Build the promotion case", "2027-02-28", "Promotion case written, manager talk done\nAgentic course finished\n10K time trial\nIASH client delivered by mid-February\nQ1 trek near Bangalore\nOne agency offer written down\n1,000 followers"],
  [3, "Promotion month", "2027-03-31", "All-in on work impact\nRAG project shipped; third portfolio project done\nApplications continue; interviews as they come\nalmost.adults: 5 million views by 31 Mar, then decide\nQ1 good trip\nFirst full ukulele song: Chand Baliyan\n2,000 followers, half marathon picked\nDecision and review: 31 Mar"],
  [4, "Promotion result, search continues", "2027-04-30", "Applications continue at 100 a week\nPromoted: negotiate, and weigh against any offers\nNot promoted: all-in on interviews\nMock interviews\nQ2 trek near Bangalore\n3,000 followers"],
  [5, "Offers and the 10K PR", "2027-05-31", "Interviews and offers by mid-May\nResign by about 23 May if switching\n10K race for a PR\n4,000 followers; fund reaches 5 lakh"],
  [6, "Land it", "2027-06-23", "Handover and notice period\nFollowers push to 5,000\nQ2 good trip, maybe around your birthday\nLook back at the whole plan\nSet the next half-year\nFinish line: 23 Jun"],
];
await up("plan_month", months.map(([month, theme, review_date, notes]) => ({ year: Y, month, theme, review_date, notes, tolerance_pct: 80 })), "user_id,year,month");

const C = (id, title, cadence, o = {}) => ({ id, title, cadence, amount: o.amount ?? null, amount_weekend: o.weekend ?? null, unit: o.unit ?? null, must_hit: o.must ?? false, start_date: o.start ?? "2026-12-26", end_date: o.end ?? null, due_date: o.due ?? null, metric_key: o.metric ?? null, pillar_id: o.pillar ? `y${Y}-p${o.pillar}` : null, note: o.note ?? null, status: "active", sort_order: o.sort ?? 100 });
const commitments = [
  C("study-block", "Study block", "daily", { amount: 90, weekend: 150, unit: "min", must: true, metric: "study_minutes", pillar: 2, sort: 1, note: "Databricks first, then the Udemy courses." }),
  C("databricks-exam", "Databricks GenAI exam, 15 Jan", "once", { amount: 1500, unit: "min", must: true, metric: "study_minutes", due: "2027-01-15", pillar: 2, sort: 2, note: "Sections 4 to 13 are about 21.5 h, plus revision." }),
  C("gym", "Gym days", "weekly", { amount: 3, unit: "days", must: true, metric: "gym_days", start: "2026-12-28", pillar: 6, sort: 3, note: "Target 4 when it is going well." }),
  C("runs", "Runs", "weekly", { amount: 2, unit: "runs", must: true, metric: "run_days", start: "2026-12-28", pillar: 6, sort: 4 }),
  C("reels", "Face reels on @yashraj.decodes (shot, edited, posted by you)", "weekly", { amount: 4, unit: "reels", must: true, metric: "reels_face", start: "2027-01-04", pillar: 3, sort: 5, note: "Face reels only. Pipeline reels are counted separately." }),
  C("pipeline-reels", "Pipeline reels (setting video with an overlay)", "weekly", { unit: "reels", metric: "reels_pipeline", start: "2027-01-04", pillar: 3, sort: 5, note: "No target set. Tracked so you can see the mix." }),
  C("research-paper", "Read one research paper", "weekly", { amount: 1, unit: "paper", must: true, start: "2027-01-04", pillar: 2, sort: 6 }),
  C("applications-exam-week", "Applications (exam week)", "weekly", { amount: 50, unit: "applications", must: true, start: "2027-01-11", end: "2027-01-17", pillar: 1, sort: 7, note: "Includes Naukri and cold messages." }),
  C("applications", "Applications", "weekly", { amount: 100, unit: "applications", must: true, start: "2027-01-18", end: "2027-05-16", pillar: 1, sort: 8, note: "Includes Naukri and cold messages. About 30% abroad." }),
  C("resume-linkedin", "Indian resume and LinkedIn refreshed", "once", { must: true, due: "2027-01-10", pillar: 1, sort: 9 }),
  C("uk-sg-resumes", "UK and Singapore resumes (date to be decided)", "once", { pillar: 1, sort: 10, note: "No timeline yet. Add a date when you decide one." }),
  C("agentic-course", "Agentic AI course (Udemy), from scratch", "once", { amount: 100, unit: "%", must: true, start: "2027-01-16", due: "2027-02-28", pillar: 2, sort: 11, note: "Log progress in percent, or say which section you finished." }),
  C("production-track", "Production RAG and Production Track", "once", { amount: 100, unit: "%", must: true, start: "2027-03-01", due: "2027-03-31", pillar: 2, sort: 12 }),
  C("substack", "Substack article", "weekly", { amount: 1, unit: "article", start: "2027-01-04", pillar: 3, sort: 20 }),
  C("linkedin-outreach", "LinkedIn outreach", "weekly", { amount: 4, unit: "people", start: "2027-01-11", pillar: 1, sort: 21 }),
  C("weekly-talk", "Unscripted 2-minute talk", "weekly", { amount: 1, unit: "talk", start: "2027-01-04", pillar: 7, sort: 22 }),
  C("news", "Tech news", "daily", { amount: 15, unit: "min", start: "2027-01-01", pillar: 3, sort: 30 }),
  C("ukulele", "Ukulele", "daily", { amount: 15, unit: "min", start: "2027-01-01", pillar: 7, sort: 31 }),
  C("reading-pages", "Read 20 pages", "daily", { amount: 20, unit: "pages", start: "2027-01-01", pillar: 7, sort: 32 }),
  C("night-checkin", "Night check-in", "daily", { amount: 1, unit: "check-in", metric: "checkin_days", pillar: 8, sort: 33 }),
  C("networth-baseline", "Net-worth baseline sheet", "once", { due: "2027-01-05", pillar: 4, sort: 40 }),
  C("baseline-lifts", "Baseline lifts logged (curl, bench, squat, deadlift)", "once", { due: "2027-01-10", pillar: 6, sort: 41 }),
  C("uk-football-followup", "Follow up with the UK football client", "once", { due: "2027-01-15", pillar: 5, sort: 42 }),
  C("fund-home", "Choose where the accessible fund sits", "once", { due: "2027-01-31", pillar: 4, sort: 43 }),
  C("plan-trips", "Plan the year's treks and trips", "once", { due: "2027-01-31", pillar: 6, sort: 44 }),
  C("readkernel-instantdm", "ReadKernel and Instant DM wrapped up", "once", { due: "2027-01-31", pillar: 2, sort: 45 }),
  C("third-project", "Pick the third portfolio project", "once", { due: "2027-01-31", pillar: 2, sort: 46 }),
  C("partner-criteria", "Partner criteria written down", "once", { due: "2027-01-31", pillar: 5, sort: 47 }),
  C("neural-nets-series", "Finish the neural networks series", "once", { due: "2027-01-31", pillar: 2, sort: 48 }),
];
const tf = [["jan", 700, "2027-01-31"], ["feb", 1000, "2027-02-28"], ["mar", 2000, "2027-03-31"], ["apr", 3000, "2027-04-30"], ["may", 4000, "2027-05-31"], ["jun", 5000, "2027-06-23"]];
for (const [m, n, due] of tf) commitments.push(C(`followers-${m}`, `${n.toLocaleString("en-IN")} followers on @yashraj.decodes`, "once", { amount: n, unit: "followers", metric: "metric:followers_yashraj", due, pillar: 3, sort: 60 }));
const ff = [["jan", 180000, "2027-01-31"], ["feb", 260000, "2027-02-28"], ["mar", 340000, "2027-03-31"], ["apr", 420000, "2027-04-30"], ["may", 500000, "2027-05-31"]];
for (const [m, n, due] of ff) commitments.push(C(`fund-${m}`, `Accessible fund ${(n / 100000).toFixed(1)} lakh`, "once", { amount: n, unit: "₹", metric: "metric:fund_balance", due, pillar: 4, sort: 61, note: "Assumes about 80,000 saved a month, trips excluded. Check against real savings at the first review." }));
await up("commitment", commitments, "user_id,id");

const baseline = [["mf_value", 593837, "₹"], ["stocks_value", 1130000, "₹"], ["dad_managed_value", 515000, "₹"], ["bank_balance", 100000, "₹"], ["fund_balance", 100000, "₹"], ["followers_yashraj", 410, "followers"], ["monthly_income", 135000, "₹"]];
for (const [k, v, u] of baseline) {
  must(await db.from("review_metric").delete().eq("user_id", user).eq("year", 2026).eq("month", 12).eq("key", k));
  must(await db.from("review_metric").insert({ user_id: user, year: 2026, month: 12, key: k, value_number: v, unit: u, source: "user", measured_on: "2026-12-24" }));
}

await up("year_summary", [{ year: 2026, headline: "The year Loop, the content and the running started." }], "user_id,year");
const have = must(await db.from("year_summary_item").select("id").eq("user_id", user).eq("year", 2026));
if (!have.data.length) {
  const items = [
    ["Career", "Formally moved to the Data Scientist title at MIQ.", null],
    ["Content", "Started Instagram content: one reel reached about 40K views and another more than 10K; 50 or more face-to-camera reels.", "250 to 410 followers"],
    ["Content", "Followers went from about 250 in late November to 410 on 24 December.", "410 followers"],
    ["Fitness", "Finished a first half marathon (finish time about 3 h 3 min, approximate; to confirm).", "about 3:03"],
    ["Fitness", "Ran a 10.01 km race on 24 May at 7:27 per km; May had 11 runs and 59.3 km.", "10.01 km, 7:27/km"],
    ["Money", "Investments on 24 December: mutual funds 5,93,837; stocks about 11,30,000; 5,15,000 invested by your father in the market (your money); about 1,00,000 in the bank.", "about 23.4 lakh"],
    ["Money", "Monthly income 1,35,000.", "1,35,000 a month"],
    ["Freelance", "First client paid 28,000 in total, your cut 14,000. Second client 2,75,000 in total, your half about 1,37,500; first payment of 20,000 expected soon. Counted only when it reaches your bank.", "14,000 received"],
    ["Built", "Built Compound (now Loop), ReadKernel (live at readkernel.in), Instant DM, a Strava MCP server, a public repo (claude-effects-reel) and a study-notes site. ReadKernel and Instant DM are built but not yet optimized or pushed to real audiences; that is January 2027 work.", null],
    ["Learning", "Databricks GenAI certification in progress (exam 15 Jan 2027); Ed Donner's agentic AI course and the production RAG series are next.", null],
    ["Community", "Started the almost.adults page and podcast with a friend, and a running community in Bangalore.", null],
  ];
  must(await db.from("year_summary_item").insert(items.map(([area, text, figure], i) => ({ user_id: user, year: 2026, area, text, figure, confirmed: false, position: i + 1 }))));
}

must(await db.from("goals").update({ deadline: "2027-01-15", status: "Studying", note: "Exam on 15 Jan 2027. About 21.5 h of sections 4 to 13 left on 25 Dec 2026, plus revision and the practice test." }).eq("user_id", user).eq("id", "databricks"));
must(await db.from("goals").update({ deadline: null, status: "Parked (learning resource)", note: "The Mother of AI RAG repo. No date for now; kept as a learning resource." }).eq("user_id", user).eq("id", "phase1-rag-repo"));
must(await db.from("goals").update({ current: 410, note: "410 followers on 24 Dec 2026. Goal: 5,000 by 23 Jun 2027." }).eq("user_id", user).eq("id", "followers"));
must(await db.from("courses").update({ active: false }).eq("user_id", user).eq("id", "pytorch"));

console.log("Seeded:", { pillars: pillarRows.length, actions: actionRows.length, months: months.length, commitments: commitments.length });
