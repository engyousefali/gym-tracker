import type { Unit } from '@/db/schema';

export type SetLite = { weight: number | null; reps: number | null; durationSeconds?: number | null };
export type SessionSets = { sessionId: number; date: string; sets: SetLite[] };

/** Estimated one-rep max, Epley: w × (1 + r / 30). Only meaningful for kg (never for plates). */
export function epley(weight: number, reps: number): number {
  return weight * (1 + reps / 30);
}

export type ProgressPoint = {
  sessionId: number;
  date: string;
  maxWeight: number | null; // heaviest set of the session
  repsAtMax: number | null; // reps of that heaviest set (best reps if tied)
  e1rm: number | null; // best Epley estimate of the session, kg only
  maxReps: number | null; // most reps in one set (bodyweight work has no weight)
  maxDuration: number | null; // longest timed set, seconds (cardio, plank)
};

/** One point per session for a single (equipment, unit) series, oldest first. */
export function toPoints(sessions: SessionSets[], unit: Unit): ProgressPoint[] {
  return sessions
    .map((s) => {
      let maxWeight: number | null = null;
      let repsAtMax: number | null = null;
      let e1rm: number | null = null;
      let maxReps: number | null = null;
      let maxDuration: number | null = null;
      for (const { weight, reps, durationSeconds } of s.sets) {
        if (reps != null && (maxReps == null || reps > maxReps)) maxReps = reps;
        if (durationSeconds != null && (maxDuration == null || durationSeconds > maxDuration)) {
          maxDuration = durationSeconds;
        }
        if (weight == null) continue;
        if (maxWeight == null || weight > maxWeight || (weight === maxWeight && (reps ?? 0) > (repsAtMax ?? 0))) {
          maxWeight = weight;
          repsAtMax = reps;
        }
        if (unit === 'kg' && reps != null && reps > 0) {
          const est = epley(weight, reps);
          if (e1rm == null || est > e1rm) e1rm = est;
        }
      }
      return { sessionId: s.sessionId, date: s.date, maxWeight, repsAtMax, e1rm, maxReps, maxDuration };
    })
    .filter((p) => p.maxWeight != null || p.maxReps != null || p.maxDuration != null)
    .sort((a, b) => (a.date === b.date ? a.sessionId - b.sessionId : a.date < b.date ? -1 : 1));
}

export type PersonalRecord = { value: number; date: string; detail: number | null };

/** Personal records of one series: heaviest weight, best estimated 1RM (kg only), most reps, longest time. */
export function personalRecords(points: ProgressPoint[]) {
  const best = (pick: (p: ProgressPoint) => number | null, detail: (p: ProgressPoint) => number | null) =>
    points.reduce<PersonalRecord | null>((acc, p) => {
      const v = pick(p);
      // ">" keeps the earliest session that reached the record.
      return v != null && (acc == null || v > acc.value) ? { value: v, date: p.date, detail: detail(p) } : acc;
    }, null);
  return {
    weight: best((p) => p.maxWeight, (p) => p.repsAtMax),
    e1rm: best((p) => p.e1rm, () => null),
    reps: best((p) => p.maxReps, () => null),
    duration: best((p) => p.maxDuration, () => null),
  };
}

/** Workout days per month for the last `count` months (oldest first), zero-filled. */
export function monthlyDays(rows: { month: string; days: number }[], count: number, today = new Date()) {
  const byMonth = new Map(rows.map((r) => [r.month, r.days]));
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - (count - 1 - i), 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { month, days: byMonth.get(month) ?? 0 };
  });
}
