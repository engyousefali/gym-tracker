import { and, eq } from 'drizzle-orm';

import type { ImportRow } from '@/features/import/csv';

import { db } from './client';
import { dayTemplates, exercises, sessionExercises, sessions, sets, variants, type Unit } from './schema';

export type ImportResult = {
  sessions: number;
  sets: number;
  skipped: { date: string; day: string }[]; // already in the history
  newExercises: string[];
  newVariants: string[];
};

/**
 * Writes parsed CSV rows as finished sessions with source 'imported', in one transaction.
 * One session per (date, day); one session exercise per (exercise, equipment, unit) inside it.
 * Exercises and equipment missing from the library are created. A (date, day) that already has a
 * session is skipped, so importing the same file twice doesn't duplicate it.
 */
export function importWorkouts(rows: ImportRow[]): ImportResult {
  const result: ImportResult = { sessions: 0, sets: 0, skipped: [], newExercises: [], newVariants: [] };

  // Group in file order.
  const groups = new Map<string, { date: string; day: string; rows: ImportRow[] }>();
  for (const r of rows) {
    const key = `${r.date}|${r.day}`;
    if (!groups.has(key)) groups.set(key, { date: r.date, day: r.day, rows: [] });
    groups.get(key)!.rows.push(r);
  }

  db.transaction((tx) => {
    const exerciseId = (name: string): number => {
      const found = tx.select({ id: exercises.id }).from(exercises).where(eq(exercises.name, name)).get();
      if (found) return found.id;
      result.newExercises.push(name);
      return tx.insert(exercises).values({ name }).returning({ id: exercises.id }).get().id;
    };

    const variantFor = (exId: number, exName: string, equipment: string, unit: Unit | null) => {
      const found = tx
        .select()
        .from(variants)
        .where(and(eq(variants.exerciseId, exId), eq(variants.equipment, equipment)))
        .get();
      if (found) return found;
      result.newVariants.push(`${exName} · ${equipment}`);
      const defaultUnit: Unit = unit ?? (equipment.includes('كابل') ? 'plates' : 'kg');
      return tx.insert(variants).values({ exerciseId: exId, equipment, defaultUnit }).returning().get();
    };

    const now = new Date().toISOString();
    for (const g of groups.values()) {
      const existing = tx
        .select({ id: sessions.id })
        .from(sessions)
        .where(and(eq(sessions.date, g.date), eq(sessions.dayName, g.day)))
        .get();
      if (existing) {
        result.skipped.push({ date: g.date, day: g.day });
        continue;
      }

      const template = tx.select({ id: dayTemplates.id }).from(dayTemplates).where(eq(dayTemplates.name, g.day)).get();
      const sessionId = tx
        .insert(sessions)
        .values({ date: g.date, dayName: g.day, dayTemplateId: template?.id ?? null, endedAt: now, source: 'imported' })
        .returning({ id: sessions.id })
        .get().id;
      result.sessions++;

      const blocks = new Map<string, { exId: number; variantId: number | null; unit: Unit; rows: ImportRow[] }>();
      for (const r of g.rows) {
        if (!r.exercise) continue; // a day-only row: the session alone records the workout
        const exId = exerciseId(r.exercise);
        const variant = r.equipment ? variantFor(exId, r.exercise, r.equipment, r.unit) : null;
        const unit: Unit = r.unit ?? variant?.defaultUnit ?? 'kg';
        const key = `${exId}|${variant?.id ?? ''}|${unit}`;
        if (!blocks.has(key)) blocks.set(key, { exId, variantId: variant?.id ?? null, unit, rows: [] });
        blocks.get(key)!.rows.push(r);
      }

      let order = 0;
      for (const b of blocks.values()) {
        const seId = tx
          .insert(sessionExercises)
          .values({ sessionId, exerciseId: b.exId, variantId: b.variantId, unit: b.unit, sortOrder: order++ })
          .returning({ id: sessionExercises.id })
          .get().id;
        // Rows without numbers only mark the exercise as done. Explicit set numbers first (stable),
        // then rows without one in file order; stored as 1..n.
        const ordered = b.rows
          .filter((r) => r.weight != null || r.reps != null)
          .sort((x, y) => (x.setNumber ?? Infinity) - (y.setNumber ?? Infinity));
        if (ordered.length === 0) continue;
        tx.insert(sets)
          .values(
            ordered.map((r, i) => ({ sessionExerciseId: seId, setNumber: i + 1, weight: r.weight, reps: r.reps })),
          )
          .run();
        result.sets += ordered.length;
      }
    }
  });

  return result;
}
