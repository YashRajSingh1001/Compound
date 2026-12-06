import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const userId = process.env.COMPOUND_USER_ID;

if (!url || !serviceKey || !userId) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or COMPOUND_USER_ID in .env.local");
  process.exit(1);
}

const db = createClient(url, serviceKey, { auth: { persistSession: false } });

const stableId = (seed: string) => {
  const h = createHash("sha1").update(seed).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const noon = (date: string) => `${date}T12:00:00Z`;

async function put(table: string, rows: Record<string, unknown>[], onConflict: string) {
  if (!rows.length) return;
  const { error } = await db.from(table).upsert(rows.map((r) => ({ user_id: userId, ...r })), { onConflict, ignoreDuplicates: true });
  if (error) throw new Error(`${table}: ${error.message}`);
  console.log(`${table}: ${rows.length} checked`);
}

const GOALS = [
  {
    id: "followers",
    sort_order: 1,
    title: "5,000 followers on @yashraj.decodes",
    kind: "number",
    current: 269,
    target: 5000,
    unit: "followers",
    deadline: "2027-06-23",
    metric: "followers.yashraj.decodes",
    note: "By my 25th birthday. 269 followers as checked on Instagram on 28 Nov 2026.",
  },
  {
    id: "career",
    sort_order: 2,
    title: "Senior Data Scientist at MIQ, or a new job",
    kind: "milestone",
    deadline: "2027-03-31",
    status: "Preparing",
    note: "Promotion with a good raise by March 2027. If not, switch by April–May (30-day notice).",
  },
  {
    id: "databricks",
    sort_order: 3,
    title: "Databricks GenAI Engineer Associate",
    kind: "milestone",
    deadline: "2026-12-15",
    status: "Studying",
    note: "Promised to my manager for mid-December. 45 questions, 90 minutes, $200. Section 1 of 6 done, quiz 8/10.",
  },
  {
    id: "pay-32-lpa",
    sort_order: 4,
    title: "A 32 LPA job",
    kind: "milestone",
    deadline: "2027-07-31",
    status: "Preparing",
    note: "First aimed for a switch in March 2027, then gave the courses until July 2027 to do them properly.",
  },
  { id: "tcs-10k", sort_order: 5, title: "TCS World 10K in under 60 minutes", kind: "milestone", deadline: "2027-04-25", status: "Training", note: "From the vision board." },
  { id: "pace-6", sort_order: 6, title: "A steady 6:00/km pace", kind: "milestone", deadline: "2027-04-25", status: "Training", note: "From the vision board." },
];

const COURSES = [
  {
    id: "databricks",
    title: "Databricks GenAI Engineer Associate prep",
    provider: "Exam guide",
    goal_id: "databricks",
    sort_order: 1,
    sections: [
      {
        title: "Design Applications",
        status: "done",
        notes:
          "2026-11-28: quiz 8/10. Missed: an agent picks a tool from its name and description, so a better embedding model inside the tool won't change which tool is picked; numbers in tables go to Genie, not a Knowledge Assistant.",
      },
      { title: "Data Preparation" },
      { title: "Application Development" },
      { title: "Assembling and Deploying Applications" },
      { title: "Governance" },
      { title: "Evaluation and Monitoring" },
    ],
  },
  {
    id: "agentic-ai",
    title: "The Complete Agentic AI Engineering Course",
    provider: "Udemy (Ed Donner)",
    goal_id: null,
    sort_order: 2,
    sections: [
      { title: "Foundations", duration_min: 348 },
      { title: "OpenAI Agents SDK", duration_min: 229 },
      { title: "CrewAI", duration_min: 199 },
      { title: "LangGraph", duration_min: 181 },
      { title: "AutoGen", duration_min: 121 },
      { title: "MCP", duration_min: 195 },
    ],
  },
];

const ENTRIES = [
  {
    date: "2026-11-25",
    area: "content",
    kind: "posted",
    account: "yashraj.decodes",
    n: 1,
    text: "Posted the LingSante reel (Ant Group's open-source medical AI): 25.3k views and 385 likes, best yet, about 100 new followers from it",
  },
  { date: "2026-11-27", area: "content", kind: "posted", account: "yashraj.decodes", n: 1, text: "Posted 1 reel on @yashraj.decodes" },
  { date: "2026-11-27", area: "content", kind: "recorded", account: "yashraj.decodes", n: 3, text: "Recorded 3 videos" },
  { date: "2026-11-27", area: "study", kind: "note", text: "Mapped out the upskilling plan and built Databricks GenAI exam notes with Claude" },
  { date: "2026-11-28", area: "content", kind: "posted", account: "yashraj.decodes", n: 2, text: "Edited and posted 2 of yesterday's 3 recordings on @yashraj.decodes" },
  { date: "2026-11-28", area: "content", kind: "posted", account: "almost.adults", n: 1, text: "Posted 1 video on almost.adults" },
  { date: "2026-11-28", area: "study", kind: "milestone", text: "Bought Ed Donner's Agentic AI Engineering course (6 sections, about 21 hours)" },
  { date: "2026-11-28", area: "study", kind: "milestone", course_id: "databricks", text: "Finished Databricks Section 1 late at night and scored 8/10 on the Section 1 quiz" },
];

const CHECKINS = [
  { date: "2026-11-27", rating: "Good", verdict: "Solid content day: 3 videos recorded and 1 posted. Nothing on study or the gym, though." },
  {
    date: "2026-11-28",
    rating: "Okay",
    verdict:
      "3 posts across two pages, nice. Study minutes: zero. Buying a course isn't studying it, and the Databricks exam is 17 days away with no prep logged yet.",
  },
];

const READING = [
  {
    id: "n8n",
    title: "n8n: how it was built and how it makes money",
    status: "to read",
    added: "2026-11-28",
    questions: [
      "When it started and how it was built",
      "What runs underneath: how low-code/no-code platforms work",
      "Founding team and headcount",
      "Revenue",
      "Big companies using it",
    ],
  },
];

const BACKLOG = [
  { id: "readkernel-doc", title: "Document ReadKernel", status: "blocked", added: "2026-11-28", next_step: "Go through my friend's architecture HTML, then write the write-up" },
  { id: "readkernel-users", title: "Get people using ReadKernel", status: "to do", added: "2026-11-28", next_step: "Video, LinkedIn post and article, then collect feedback" },
  { id: "projects-content", title: "Videos, LinkedIn posts and articles on my other projects", status: "to do", added: "2026-11-28", next_step: "List the projects" },
  {
    id: "adtech-depth",
    title: "Get stronger on adtech for the promotion: MMM, Bayesian vs frequentist, incrementality (geo holdout, causal impact/BSTS), programmatic news",
    status: "to do",
    added: "2026-11-27",
    next_step: "Pick the first topic and block 30 minutes for it",
  },
  {
    id: "databricks-plan",
    title: "Databricks: choose compress or reset",
    status: "to do",
    added: "2026-12-04",
    next_step: "Compress: Sections 2–6 by 10 Dec, practice test 11 Dec. Reset: tell my manager I'll take it in early January.",
  },
  {
    id: "next-courses",
    title: "Decide on Ed Donner's Core/LLM Engineering and Production Track, and Educative's Forward Deployed Engineer course",
    status: "to do",
    added: "2026-11-27",
    next_step: "Decide whether to buy now or after the Agentic AI course",
  },
];

const WEEKLY = [
  { key: "gym", label: "Gym sessions", area: "fitness", kind: "workout", account: null, measure: "count", target: 4, sort_order: 1 },
  { key: "runs", label: "Runs", area: "fitness", kind: "run", account: null, measure: "count", target: 2, sort_order: 2 },
  { key: "study", label: "Study", area: "study", kind: null, account: null, measure: "minutes", target: 750, sort_order: 3 },
  { key: "reels", label: "Reels on @yashraj.decodes", area: "content", kind: "posted", account: "yashraj.decodes", measure: "n", target: 3, sort_order: 4 },
  { key: "checkins", label: "Days checked in", area: null, kind: null, account: null, measure: "checkins", target: 7, sort_order: 5 },
];

const PYTORCH_DONE = 2;

async function pytorchCourse() {
  const { data: milestone } = await db.from("targets").select("id, name").eq("user_id", userId).eq("kind", "milestone").ilike("name", "%pytorch%").maybeSingle();
  if (!milestone) return null;
  const { data: tasks } = await db.from("tasks").select("title, est_minutes, status, sort").eq("user_id", userId).eq("milestone_id", milestone.id).order("sort");
  if (!tasks?.length) return null;
  return {
    id: "pytorch",
    title: milestone.name,
    provider: "learnpytorch.io",
    goal_id: null,
    sort_order: 3,
    sections: tasks.map((t, i) => {
      const done = i < PYTORCH_DONE || t.status === "done";
      return {
        title: t.title,
        duration_min: t.est_minutes ?? 0,
        status: done ? "done" : t.status === "in_progress" ? "doing" : "todo",
        done_min: done ? (t.est_minutes ?? 0) : 0,
      };
    }),
  };
}

async function v1History() {
  const { data: targets } = await db.from("targets").select("id, name, rules").eq("user_id", userId);
  const { data: logs } = await db.from("daily_logs").select("id, log_date, target_id, value, tag").eq("user_id", userId);
  const name = (id: string) => targets?.find((t) => t.id === id)?.name ?? "";
  const entries: Record<string, unknown>[] = [];
  const metrics: Record<string, unknown>[] = [];
  for (const log of logs ?? []) {
    const target = name(log.target_id).toLowerCase();
    const base = { id: log.id, date: log.log_date, source: "v1" };
    if (target === "workout" && log.tag === "gym") entries.push({ ...base, area: "fitness", kind: "workout", text: "Gym session (logged in Compound v1)" });
    else if (target === "workout" && log.tag === "run") entries.push({ ...base, area: "fitness", kind: "run", text: "Run (logged in Compound v1)" });
    else if (target === "study block")
      entries.push({
        ...base,
        area: "study",
        kind: "studied",
        minutes: log.value,
        course_id: log.tag === "genai" ? "databricks" : log.tag === "pytorch" ? "pytorch" : null,
        text: log.tag === "genai" ? "Studied for the Databricks GenAI cert (logged in Compound v1)" : log.tag === "pytorch" ? "Studied PyTorch (logged in Compound v1)" : "Studied (logged in Compound v1)",
      });
    else if (target.startsWith("reels"))
      entries.push({ ...base, area: "content", kind: "posted", account: "yashraj.decodes", n: log.value, text: "Posted a reel on @yashraj.decodes (logged in Compound v1)" });
    else if (target.includes("followers"))
      metrics.push({ metric: "followers.yashraj.decodes", value: log.value, date: log.log_date, source: "Compound v1" });
  }
  return { entries, metrics };
}

async function main() {
  await put("goals", GOALS, "user_id,id");

  const pytorch = await pytorchCourse();
  const courses = pytorch ? [...COURSES, pytorch] : COURSES;
  await put(
    "courses",
    courses.map(({ sections: _sections, ...course }) => course),
    "user_id,id",
  );
  await put(
    "course_sections",
    courses.flatMap((course) =>
      course.sections.map((section, i) => ({
        course_id: course.id,
        n: i + 1,
        title: section.title,
        duration_min: "duration_min" in section ? section.duration_min : 0,
        done_min: "done_min" in section ? section.done_min : 0,
        status: "status" in section ? section.status : "todo",
        notes: "notes" in section ? section.notes : null,
      })),
    ),
    "user_id,course_id,n",
  );

  const history = await v1History();
  await put(
    "log_entries",
    [...ENTRIES.map((e) => ({ id: stableId(`seed|${e.date}|${e.text}`), source: "seed", ...e })), ...history.entries],
    "id",
  );
  await put("day_checkins", CHECKINS, "user_id,date");
  await put(
    "metric_snapshots",
    [{ metric: "followers.yashraj.decodes", value: 269, date: "2026-11-28", source: "Instagram profile" }, ...history.metrics],
    "user_id,metric,date",
  );
  await put("reading_items", READING.map((r) => ({ ...r, updated_at: noon(r.added) })), "user_id,id");
  await put("backlog_items", BACKLOG.map((b) => ({ ...b, updated_at: noon(b.added) })), "user_id,id");
  await put("weekly_targets", WEEKLY, "user_id,key");
  const split = await db
    .from("weekly_targets")
    .update({ per_weekday: 90, per_weekend_day: 150 })
    .eq("user_id", userId)
    .eq("key", "study")
    .is("per_weekday", null);
  console.log(split.error ? "weekly_targets: run 0007_weekly_day_split.sql, then seed again, for the weekday/weekend study split" : "weekly_targets: study split set to 90 weekdays / 150 weekends");

  const idea = "Judge-sorter game for Databricks prep";
  const { data: existing } = await db.from("ideas").select("id").eq("user_id", userId).eq("title", idea).maybeSingle();
  if (!existing) {
    const { error } = await db.from("ideas").insert({
      user_id: userId,
      title: idea,
      category: "Project",
      context: "Came up in the Databricks prep chat; status unclear",
      status: "new",
      source: "chat",
      created_at: noon("2026-11-28"),
      updated_at: noon("2026-11-28"),
    });
    if (error) throw new Error(`ideas: ${error.message}`);
  }
  console.log("ideas: checked");
  console.log("Seed complete.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
