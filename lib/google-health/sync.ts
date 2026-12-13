import "server-only";

import { addDays } from "../dates";
import { createAdminClient } from "../supabase/admin";
import { healthFetch } from "./api";

type CivilDate = { year: number; month: number; day: number };
type Rollup = { civilStartTime?: { date?: CivilDate } } & Record<string, unknown>;
type RollupReply = { rollupDataPoints?: Rollup[] };
type Point = { name?: string } & Record<string, unknown>;
type ListReply = { dataPoints?: Point[]; nextPageToken?: string };

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: CivilDate) => `${d.year}-${pad(d.month)}-${pad(d.day)}`;
const civil = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return { date: { year, month, day }, time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } };
};
const num = (value: unknown): number | null => {
  const n = typeof value === "string" ? Number(value) : typeof value === "number" ? value : NaN;
  return Number.isFinite(n) ? n : null;
};

async function rollup(userId: string, type: string, from: string, to: string): Promise<Rollup[]> {
  const reply = await healthFetch<RollupReply>(userId, `users/me/dataTypes/${type}/dataPoints:dailyRollUp`, {
    method: "POST",
    body: { range: { start: civil(from), end: civil(addDays(to, 1)) }, windowSizeDays: 1 },
  });
  return reply.rollupDataPoints ?? [];
}

async function list(userId: string, type: string, filter: string, maxPages = 4): Promise<Point[]> {
  const out: Point[] = [];
  let pageToken = "";
  for (let page = 0; page < maxPages; page++) {
    const query = new URLSearchParams({ filter, pageSize: "50" });
    if (pageToken) query.set("pageToken", pageToken);
    const reply = await healthFetch<ListReply>(userId, `users/me/dataTypes/${type}/dataPoints?${query}`);
    out.push(...(reply.dataPoints ?? []));
    if (!reply.nextPageToken) break;
    pageToken = reply.nextPageToken;
  }
  return out;
}

type DayField = Record<string, number | null>;
type DayRow = { date: string } & Record<string, string | number | null>;

async function saveDays(userId: string, rows: DayRow[]) {
  if (!rows.length) return;
  const { error } = await createAdminClient()
    .from("health_daily")
    .upsert(rows.map((r) => ({ user_id: userId, updated_at: new Date().toISOString(), ...r })), { onConflict: "user_id,date" });
  if (error) throw new Error(error.message);
}

function dayRows(points: Rollup[], pick: (p: Rollup) => DayField): DayRow[] {
  return points.flatMap((p) => {
    const d = p.civilStartTime?.date;
    return d ? [{ date: iso(d), ...pick(p) }] : [];
  });
}

const kind = (type: string): "run" | "strength" | "mobility" | "cardio" | "other" => {
  const t = type.toUpperCase();
  if (/RUN|JOG|TREADMILL/.test(t)) return "run";
  if (/WEIGHT|STRENGTH|CROSSFIT|HIIT|CALISTHENIC/.test(t)) return "strength";
  if (/YOGA|PILATES|STRETCH/.test(t)) return "mobility";
  if (/WALK|HIK|CYCL|BIK|SWIM|ELLIPTICAL|AEROBIC|CARDIO|ROW|SPIN/.test(t)) return "cardio";
  return "other";
};

export type SyncResult = { from: string; to: string; ok: string[]; failed: string[]; workouts: number; runs: number };

export async function syncHealth(userId: string, today: string, days = 7): Promise<SyncResult> {
  const from = addDays(today, -(Math.min(Math.max(days, 1), 14) - 1));
  const result: SyncResult = { from, to: today, ok: [], failed: [], workouts: 0, runs: 0 };
  const attempt = async (label: string, fn: () => Promise<void>) => {
    try {
      await fn();
      result.ok.push(label);
    } catch (error) {
      result.failed.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  await attempt("steps", async () => saveDays(userId, dayRows(await rollup(userId, "steps", from, today), (p) => ({ steps: num((p.steps as { countSum?: string } | undefined)?.countSum) }))));
  await attempt("distance", async () =>
    saveDays(userId, dayRows(await rollup(userId, "distance", from, today), (p) => ({ distance_m: (num((p.distance as { millimetersSum?: string } | undefined)?.millimetersSum) ?? 0) / 1000 }))),
  );
  await attempt("active calories", async () =>
    saveDays(userId, dayRows(await rollup(userId, "active-energy-burned", from, today), (p) => ({ active_kcal: num((p.activeEnergyBurned as { kcalSum?: number } | undefined)?.kcalSum) }))),
  );
  await attempt("total calories", async () =>
    saveDays(userId, dayRows(await rollup(userId, "total-calories", from, today), (p) => ({ total_kcal: num((p.totalCalories as { kcalSum?: number } | undefined)?.kcalSum) }))),
  );
  await attempt("heart rate", async () =>
    saveDays(
      userId,
      dayRows(await rollup(userId, "heart-rate", from, today), (p) => {
        const h = p.heartRate as { beatsPerMinuteAvg?: number; beatsPerMinuteMin?: number; beatsPerMinuteMax?: number } | undefined;
        return { hr_avg: num(h?.beatsPerMinuteAvg), hr_min: num(h?.beatsPerMinuteMin), hr_max: num(h?.beatsPerMinuteMax) };
      }),
    ),
  );
  await attempt("weight", async () =>
    saveDays(
      userId,
      dayRows(await rollup(userId, "weight", from, today), (p) => {
        const g = num((p.weight as { weightGramsAvg?: number } | undefined)?.weightGramsAvg);
        return { weight_kg: g === null ? null : Math.round(g) / 1000 };
      }),
    ),
  );

  await attempt("sleep", async () => {
    const points = await list(userId, "sleep", `sleep.interval.civil_start_time >= "${addDays(from, -1)}"`);
    const byDay = new Map<string, number>();
    for (const p of points) {
      const sleep = p.sleep as { interval?: { civilEndTime?: { date?: CivilDate } }; summary?: { minutesAsleep?: string } } | undefined;
      const end = sleep?.interval?.civilEndTime?.date;
      const minutes = num(sleep?.summary?.minutesAsleep);
      if (end && minutes !== null) byDay.set(iso(end), (byDay.get(iso(end)) ?? 0) + minutes);
    }
    await saveDays(userId, [...byDay].filter(([d]) => d >= from).map(([date, sleep_min]) => ({ date, sleep_min })));
  });

  await attempt("exercise", async () => {
    const points = await list(userId, "exercise", `exercise.interval.civil_start_time >= "${from}"`);
    const db = createAdminClient();
    for (const p of points) {
      const e = p.exercise as
        | {
            exerciseType?: string;
            displayName?: string;
            activeDuration?: string;
            interval?: { startTime?: string; endTime?: string; civilStartTime?: { date?: CivilDate } };
            metricsSummary?: { distanceMillimeters?: number; caloriesKcal?: number; averageHeartRateBeatsPerMinute?: string };
          }
        | undefined;
      const start = e?.interval?.civilStartTime?.date;
      if (!e || !start || !p.name) continue;
      const seconds = e.activeDuration ? parseFloat(e.activeDuration) : e.interval?.startTime && e.interval.endTime ? (Date.parse(e.interval.endTime) - Date.parse(e.interval.startTime)) / 1000 : NaN;
      const type = e.exerciseType ?? "";
      const sessionKind = kind(type);
      const distanceKm = e.metricsSummary?.distanceMillimeters ? e.metricsSummary.distanceMillimeters / 1_000_000 : null;
      const { data, error } = await db
        .from("workout_sessions")
        .upsert(
          {
            user_id: userId,
            date: iso(start),
            kind: sessionKind,
            focus: e.displayName ?? type.toLowerCase().replace(/_/g, " "),
            status: "done",
            source: "fitbit",
            external_id: p.name,
            duration_min: Number.isFinite(seconds) ? Math.round((seconds / 60) * 10) / 10 : null,
            distance_km: distanceKm,
            avg_hr: num(e.metricsSummary?.averageHeartRateBeatsPerMinute),
            calories: e.metricsSummary?.caloriesKcal ? Math.round(e.metricsSummary.caloriesKcal) : null,
            finished_at: e.interval?.endTime ?? null,
          },
          { onConflict: "user_id,source,external_id" },
        )
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      result.workouts += 1;
      if (sessionKind === "run" && data) {
        const { data: existing } = await db.from("log_entries").select("id").eq("user_id", userId).eq("session_id", data.id).maybeSingle();
        if (!existing) {
          const minutes = Number.isFinite(seconds) ? Math.round(seconds / 60) : null;
          await db.from("log_entries").insert({
            user_id: userId,
            date: iso(start),
            area: "fitness",
            kind: "run",
            minutes,
            text: `Run from Google Health: ${distanceKm ? `${distanceKm.toFixed(1)} km` : "distance unknown"}${minutes ? ` in ${minutes} min` : ""}`,
            session_id: data.id,
            source: "fitbit",
          });
          result.runs += 1;
        }
      }
    }
  });

  return result;
}
