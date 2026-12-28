import { and, asc, countDistinct, desc, eq, exists, inArray, isNotNull, max, sql } from 'drizzle-orm';

import type { SessionSets, SetLite } from '@/features/progress/stats';

import { db } from './client';
import { exercises, sessionExercises, sessions, sets, variants, type Unit } from './schema';

const finished = isNotNull(sessions.endedAt);
const hasSets = exists(
  db.select({ one: sql`1` }).from(sets).where(eq(sets.sessionExerciseId, sessionExercises.id)),
);

export function getExercise(exerciseId: number) {
  return db.select().from(exercises).where(eq(exercises.id, exerciseId)).get();
}

/** Distinct workout days per month (YYYY-MM), finished sessions of any source. */
export function getMonthlyWorkoutDays() {
  const month = sql<string>`substr(${sessions.date}, 1, 7)`;
  return db
    .select({ month, days: countDistinct(sessions.date) })
    .from(sessions)
    .where(finished)
    .groupBy(month)
    .all();
}

/** Exercises that have logged sets, most recently trained first. */
export function getExercisesWithHistory() {
  return db
    .select({
      id: exercises.id,
      name: exercises.name,
      muscle: exercises.muscle,
      sessionCount: countDistinct(sessions.id),
      lastDate: max(sessions.date),
    })
    .from(sessionExercises)
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(and(finished, hasSets))
    .groupBy(exercises.id)
    .orderBy(desc(max(sessions.date)), asc(exercises.name))
    .all();
}

export type Series = {
  key: string;
  variantId: number | null;
  equipment: string | null;
  unit: Unit;
  sessions: SessionSets[];
};

/**
 * An exercise's history split into series by (equipment, unit), so bar / dumbbell / cable plates
 * and kg never share a chart. Most-used series first.
 */
export function getExerciseSeries(exerciseId: number): Series[] {
  const blocks = db
    .select({
      id: sessionExercises.id,
      sessionId: sessionExercises.sessionId,
      date: sessions.date,
      variantId: sessionExercises.variantId,
      equipment: variants.equipment,
      unit: sessionExercises.unit,
    })
    .from(sessionExercises)
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .leftJoin(variants, eq(variants.id, sessionExercises.variantId))
    .where(and(eq(sessionExercises.exerciseId, exerciseId), finished, hasSets))
    .orderBy(asc(sessions.date), asc(sessions.id))
    .all();
  if (blocks.length === 0) return [];

  const setRows = db
    .select({ seId: sets.sessionExerciseId, weight: sets.weight, reps: sets.reps, durationSeconds: sets.durationSeconds })
    .from(sets)
    .where(
      inArray(
        sets.sessionExerciseId,
        blocks.map((b) => b.id),
      ),
    )
    .orderBy(asc(sets.setNumber))
    .all();
  const setsByBlock = new Map<number, SetLite[]>();
  for (const s of setRows) {
    if (!setsByBlock.has(s.seId)) setsByBlock.set(s.seId, []);
    setsByBlock.get(s.seId)!.push({ weight: s.weight, reps: s.reps, durationSeconds: s.durationSeconds });
  }

  const series = new Map<string, Series>();
  for (const b of blocks) {
    const key = `${b.variantId ?? 'none'}|${b.unit}`;
    if (!series.has(key)) {
      series.set(key, { key, variantId: b.variantId, equipment: b.equipment, unit: b.unit, sessions: [] });
    }
    const s = series.get(key)!;
    const blockSets = setsByBlock.get(b.id) ?? [];
    // The same exercise twice in one session with the same equipment counts as one session.
    const same = s.sessions.find((x) => x.sessionId === b.sessionId);
    if (same) same.sets.push(...blockSets);
    else s.sessions.push({ sessionId: b.sessionId, date: b.date, sets: [...blockSets] });
  }
  return [...series.values()].sort((a, b) => b.sessions.length - a.sessions.length);
}
