import { and, asc, count, desc, eq, exists, inArray, isNotNull, isNull, max, ne, sql } from 'drizzle-orm';

import { localDate } from '@/lib/date';

import { db } from './client';
import {
  dayTemplates,
  exercises,
  programs,
  sessionExercises,
  sessions,
  sets,
  templateExercises,
  variants,
  type SessionSource,
  type Unit,
} from './schema';

// Correlated subqueries name the outer table literally: in a single-table select drizzle renders
// `${table.col}` without the table name, which would bind to the subquery's own columns.
const sessionSetCount = sql<number>`(select count(*) from sets s join session_exercises se on se.id = s.session_exercise_id where se.session_id = "sessions"."id")`;
const sessionExerciseCount = sql<number>`(select count(distinct s.session_exercise_id) from sets s join session_exercises se on se.id = s.session_exercise_id where se.session_id = "sessions"."id")`;

// ---------- Programs and days (read only here; templates are edited from the programs screen) ----------

export function getPrograms() {
  const days = db
    .select({
      id: dayTemplates.id,
      programId: dayTemplates.programId,
      name: dayTemplates.name,
      exerciseCount: sql<number>`(select count(*) from template_exercises te where te.day_template_id = "day_templates"."id")`,
    })
    .from(dayTemplates)
    .orderBy(asc(dayTemplates.sortOrder), asc(dayTemplates.id))
    .all();

  return db
    .select()
    .from(programs)
    .orderBy(asc(programs.id))
    .all()
    .map((p) => {
      const own = days.filter((d) => d.programId === p.id);
      return {
        ...p,
        days: own,
        exerciseCount: own.reduce((sum, d) => sum + d.exerciseCount, 0),
      };
    });
}

export function getProgram(programId: number) {
  return db.select().from(programs).where(eq(programs.id, programId)).get();
}

/** Days of a program, each with its exercise count and its muscles in template order. */
export function getDays(programId: number) {
  const days = db
    .select()
    .from(dayTemplates)
    .where(eq(dayTemplates.programId, programId))
    .orderBy(asc(dayTemplates.sortOrder), asc(dayTemplates.id))
    .all();

  return days.map((day) => {
    const rows = db
      .select({ muscle: exercises.muscle })
      .from(templateExercises)
      .innerJoin(exercises, eq(exercises.id, templateExercises.exerciseId))
      .where(eq(templateExercises.dayTemplateId, day.id))
      .orderBy(asc(templateExercises.sortOrder), asc(templateExercises.id))
      .all();
    const muscles = [...new Set(rows.map((r) => r.muscle).filter((m): m is string => !!m))];
    return { ...day, exerciseCount: rows.length, muscles };
  });
}

export function getLibrary() {
  return db.select().from(exercises).orderBy(asc(exercises.id)).all();
}

// ---------- Sessions ----------

/** The workout that was started but not finished yet (ended_at IS NULL). */
export function getOpenSession() {
  return db
    .select()
    .from(sessions)
    .where(isNull(sessions.endedAt))
    .orderBy(desc(sessions.id))
    .limit(1)
    .get();
}

export function getLastFinishedSession() {
  return db
    .select({
      id: sessions.id,
      date: sessions.date,
      dayName: sessions.dayName,
      setCount: sessionSetCount,
      exerciseCount: sessionExerciseCount,
    })
    .from(sessions)
    .where(isNotNull(sessions.endedAt))
    .orderBy(desc(sessions.date), desc(sessions.id))
    .limit(1)
    .get();
}

export function getSession(sessionId: number) {
  return db.select().from(sessions).where(eq(sessions.id, sessionId)).get();
}

/**
 * Creates a session for a day and copies the day's template exercises into session_exercises.
 * From here on every edit touches the session rows only, never the template.
 */
export function startSession({
  dayTemplateId,
  date = localDate(),
  source = 'live',
}: {
  dayTemplateId: number;
  date?: string;
  source?: SessionSource;
}): number {
  return db.transaction((tx) => {
    const day = tx.select().from(dayTemplates).where(eq(dayTemplates.id, dayTemplateId)).get();
    if (!day) throw new Error(`Day template ${dayTemplateId} not found`);

    const { id: sessionId } = tx
      .insert(sessions)
      .values({
        date,
        dayTemplateId,
        dayName: day.name,
        startedAt: source === 'live' ? new Date().toISOString() : null,
        source,
      })
      .returning({ id: sessions.id })
      .get();

    const template = tx
      .select({ exerciseId: templateExercises.exerciseId })
      .from(templateExercises)
      .where(eq(templateExercises.dayTemplateId, dayTemplateId))
      .orderBy(asc(templateExercises.sortOrder), asc(templateExercises.id))
      .all();

    if (template.length) {
      tx.insert(sessionExercises)
        .values(template.map((t, i) => ({ sessionId, exerciseId: t.exerciseId, sortOrder: i })))
        .run();
    }
    return sessionId;
  });
}

/** Deletes a session (unfinished or from history) with everything logged in it. */
export function discardSession(sessionId: number) {
  db.delete(sessions).where(eq(sessions.id, sessionId)).run();
}

// ---------- Today's exercise list (session rows only) ----------

export function getSessionExercises(sessionId: number) {
  return db
    .select({
      id: sessionExercises.id,
      exerciseId: sessionExercises.exerciseId,
      sortOrder: sessionExercises.sortOrder,
      name: exercises.name,
      muscle: exercises.muscle,
    })
    .from(sessionExercises)
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(asc(sessionExercises.sortOrder), asc(sessionExercises.id))
    .all();
}

export function addExerciseToSession(sessionId: number, exerciseId: number) {
  const [{ last }] = db
    .select({ last: max(sessionExercises.sortOrder) })
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, sessionId))
    .all();
  db.insert(sessionExercises)
    .values({ sessionId, exerciseId, sortOrder: (last ?? -1) + 1 })
    .run();
}

export function removeSessionExercise(sessionExerciseId: number) {
  db.delete(sessionExercises).where(eq(sessionExercises.id, sessionExerciseId)).run();
}

/** Moves an exercise one place up (-1) or down (+1) in today's list. */
export function moveSessionExercise(sessionId: number, sessionExerciseId: number, delta: -1 | 1) {
  const list = getSessionExercises(sessionId);
  const from = list.findIndex((e) => e.id === sessionExerciseId);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= list.length) return;

  [list[from], list[to]] = [list[to], list[from]];
  db.transaction((tx) => {
    list.forEach((e, i) => {
      if (e.sortOrder !== i) {
        tx.update(sessionExercises)
          .set({ sortOrder: i })
          .where(and(eq(sessionExercises.id, e.id), eq(sessionExercises.sessionId, sessionId)))
          .run();
      }
    });
  });
}

/**
 * Ends a workout: drops sets left completely empty (no weight, reps or time), renumbers the rest,
 * and sets ended_at plus, for live workouts, the duration since it started.
 */
export function finishSession(sessionId: number) {
  const session = getSession(sessionId);
  if (!session) return;
  const now = new Date();
  const durationSeconds =
    session.source === 'live' && session.startedAt
      ? Math.max(0, Math.round((now.getTime() - new Date(session.startedAt).getTime()) / 1000))
      : null;

  db.transaction((tx) => {
    const ownExercises = tx
      .select({ id: sessionExercises.id })
      .from(sessionExercises)
      .where(eq(sessionExercises.sessionId, sessionId));
    tx.delete(sets)
      .where(
        and(
          inArray(sets.sessionExerciseId, ownExercises),
          isNull(sets.weight),
          isNull(sets.reps),
          isNull(sets.durationSeconds),
        ),
      )
      .run();
    renumberSets(tx, sessionId);
    tx.update(sessions).set({ endedAt: now.toISOString(), durationSeconds }).where(eq(sessions.id, sessionId)).run();
  });
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function renumberSets(tx: Tx, sessionId: number) {
  const rows = tx
    .select({ id: sets.id, setNumber: sets.setNumber, seId: sets.sessionExerciseId })
    .from(sets)
    .innerJoin(sessionExercises, eq(sessionExercises.id, sets.sessionExerciseId))
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(asc(sets.sessionExerciseId), asc(sets.setNumber), asc(sets.id))
    .all();
  let seId = -1;
  let n = 0;
  for (const r of rows) {
    n = r.seId === seId ? n + 1 : 1;
    seId = r.seId;
    if (r.setNumber !== n) tx.update(sets).set({ setNumber: n }).where(eq(sets.id, r.id)).run();
  }
}

/** Finished sessions, newest first, with what was logged in each. */
export function getHistory() {
  return db
    .select({
      id: sessions.id,
      date: sessions.date,
      dayName: sessions.dayName,
      source: sessions.source,
      durationSeconds: sessions.durationSeconds,
      setCount: sessionSetCount,
      exerciseCount: sessionExerciseCount,
    })
    .from(sessions)
    .where(isNotNull(sessions.endedAt))
    .orderBy(desc(sessions.date), desc(sessions.id))
    .all();
}

/** A session with its exercises (in order), the equipment and unit used, and the sets. */
export function getSessionDetail(sessionId: number) {
  const session = getSession(sessionId);
  if (!session) return undefined;
  const rows = db
    .select({
      id: sessionExercises.id,
      name: exercises.name,
      equipment: variants.equipment,
      unit: sessionExercises.unit,
    })
    .from(sessionExercises)
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .leftJoin(variants, eq(variants.id, sessionExercises.variantId))
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(asc(sessionExercises.sortOrder), asc(sessionExercises.id))
    .all();
  const exerciseRows = rows.map((r) => ({ ...r, sets: getSets(r.id) }));
  return {
    session,
    exercises: exerciseRows,
    exerciseCount: exerciseRows.filter((e) => e.sets.length > 0).length,
    setCount: exerciseRows.reduce((sum, e) => sum + e.sets.length, 0),
  };
}

// ---------- One exercise during the workout: equipment, unit, sets ----------

export function getSessionExercise(sessionExerciseId: number) {
  return db
    .select({
      id: sessionExercises.id,
      sessionId: sessionExercises.sessionId,
      exerciseId: sessionExercises.exerciseId,
      variantId: sessionExercises.variantId,
      unit: sessionExercises.unit,
      name: exercises.name,
      kind: exercises.kind,
    })
    .from(sessionExercises)
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(eq(sessionExercises.id, sessionExerciseId))
    .get();
}

export function getVariants(exerciseId: number) {
  return db.select().from(variants).where(eq(variants.exerciseId, exerciseId)).orderBy(asc(variants.id)).all();
}

const hasSets = exists(
  db.select({ one: sql`1` }).from(sets).where(eq(sets.sessionExerciseId, sessionExercises.id)),
);

/** The equipment used the last time this exercise was logged in another session. */
function getLastUsedVariantId(exerciseId: number, excludeSessionId: number): number | null {
  const row = db
    .select({ variantId: sessionExercises.variantId })
    .from(sessionExercises)
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .where(
      and(
        eq(sessionExercises.exerciseId, exerciseId),
        isNotNull(sessionExercises.variantId),
        ne(sessionExercises.sessionId, excludeSessionId),
        hasSets,
      ),
    )
    .orderBy(desc(sessions.date), desc(sessions.id))
    .limit(1)
    .get();
  return row?.variantId ?? null;
}

/** Picks equipment for an exercise that has none yet: last used, else the first in the library. */
export function ensureVariant(sessionExerciseId: number) {
  const se = getSessionExercise(sessionExerciseId);
  if (!se || se.variantId != null) return;
  const options = getVariants(se.exerciseId);
  const lastId = getLastUsedVariantId(se.exerciseId, se.sessionId);
  const pick = options.find((v) => v.id === lastId) ?? options[0];
  if (pick) selectVariant(sessionExerciseId, pick.id);
}

/** Today only: sets the equipment and switches the unit to that equipment's default. */
export function selectVariant(sessionExerciseId: number, variantId: number) {
  const variant = db.select().from(variants).where(eq(variants.id, variantId)).get();
  if (!variant) return;
  db.update(sessionExercises)
    .set({ variantId, unit: variant.defaultUnit })
    .where(eq(sessionExercises.id, sessionExerciseId))
    .run();
}

/**
 * The one workout edit that reaches the library: a new equipment option ("+") is saved in
 * `variants` so it is offered next time. Returns the (new or existing) variant id.
 */
export function addVariant(exerciseId: number, equipment: string): number {
  const name = equipment.trim();
  db.insert(variants)
    .values({ exerciseId, equipment: name, defaultUnit: name.includes('كابل') ? 'plates' : 'kg' })
    .onConflictDoNothing()
    .run();
  const row = db
    .select({ id: variants.id })
    .from(variants)
    .where(and(eq(variants.exerciseId, exerciseId), eq(variants.equipment, name)))
    .get();
  return row!.id;
}

export function setUnit(sessionExerciseId: number, unit: Unit) {
  db.update(sessionExercises).set({ unit }).where(eq(sessionExercises.id, sessionExerciseId)).run();
}

/**
 * "Last time" for a piece of equipment: the latest other session that logged sets with it. For an
 * exercise done without equipment (variantId null, e.g. plank), pass exerciseId to match those sessions.
 */
export function getLastPerformance(variantId: number | null, excludeSessionId: number, exerciseId?: number) {
  if (variantId == null && exerciseId == null) return null;
  const same =
    variantId != null
      ? eq(sessionExercises.variantId, variantId)
      : and(eq(sessionExercises.exerciseId, exerciseId!), isNull(sessionExercises.variantId));
  const last = db
    .select({ id: sessionExercises.id, unit: sessionExercises.unit, date: sessions.date })
    .from(sessionExercises)
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .where(and(same, ne(sessionExercises.sessionId, excludeSessionId), hasSets))
    .orderBy(desc(sessions.date), desc(sessions.id))
    .limit(1)
    .get();
  if (!last) return null;
  return { ...last, sets: getSets(last.id) };
}

export function getSets(sessionExerciseId: number) {
  return db
    .select()
    .from(sets)
    .where(eq(sets.sessionExerciseId, sessionExerciseId))
    .orderBy(asc(sets.setNumber), asc(sets.id))
    .all();
}

/**
 * Adds the next set, pre-filled with the previous set's weight and reps. A timed set's duration is
 * left empty for its stopwatch. Returns the new set's id.
 */
export function addSet(sessionExerciseId: number, restSeconds: number | null = null): number {
  const existing = getSets(sessionExerciseId);
  const prev = existing[existing.length - 1];
  return db
    .insert(sets)
    .values({
      sessionExerciseId,
      setNumber: existing.length + 1,
      weight: prev?.weight ?? null,
      reps: prev?.reps ?? null,
      restSeconds,
    })
    .returning({ id: sets.id })
    .get().id;
}

export function updateSet(
  setId: number,
  values: { weight?: number | null; reps?: number | null; durationSeconds?: number | null },
) {
  db.update(sets).set(values).where(eq(sets.id, setId)).run();
}

/** Deletes a set and renumbers the remaining ones 1..n. */
export function deleteSet(setId: number) {
  const row = db.select().from(sets).where(eq(sets.id, setId)).get();
  if (!row) return;
  db.transaction((tx) => {
    tx.delete(sets).where(eq(sets.id, setId)).run();
    const rest = tx
      .select({ id: sets.id, setNumber: sets.setNumber })
      .from(sets)
      .where(eq(sets.sessionExerciseId, row.sessionExerciseId))
      .orderBy(asc(sets.setNumber), asc(sets.id))
      .all();
    rest.forEach((s, i) => {
      if (s.setNumber !== i + 1) tx.update(sets).set({ setNumber: i + 1 }).where(eq(sets.id, s.id)).run();
    });
  });
}

export function countSets(sessionId: number): number {
  const [{ n }] = db
    .select({ n: count() })
    .from(sets)
    .innerJoin(sessionExercises, eq(sessionExercises.id, sets.sessionExerciseId))
    .where(eq(sessionExercises.sessionId, sessionId))
    .all();
  return n;
}

/**
 * What the rest-timer notification shows: the exercise at `index` in a live, unfinished session.
 * null when there is no such workout (finished, back-dated, or gone).
 */
export function getRestNotificationInfo(sessionId: number, index: number) {
  const session = getSession(sessionId);
  if (!session || session.endedAt != null || session.source !== 'live') return null;
  const list = getSessionExercises(sessionId);
  const current = list[Math.min(index, list.length - 1)];
  if (!current) return null;
  const row = db
    .select({ equipment: variants.equipment })
    .from(sessionExercises)
    .leftJoin(variants, eq(variants.id, sessionExercises.variantId))
    .where(eq(sessionExercises.id, current.id))
    .get();
  return { name: current.name, equipment: row?.equipment ?? null, setCount: getSets(current.id).length };
}
