import { asc, count, eq, max, sql } from 'drizzle-orm';

import { db } from './client';
import {
  dayTemplates,
  exercises,
  programs,
  sessionExercises,
  templateExercises,
  variants,
  type ExerciseKind,
  type Unit,
} from './schema';

/**
 * Editing templates and the library (screen 8). These changes apply to every future workout;
 * history is never rewritten (sessions keep their own copies and day_name).
 */

function friendly(e: unknown, duplicate: string): never {
  if (e instanceof Error && /UNIQUE/i.test(e.message)) throw new Error(duplicate);
  throw e;
}

function requireName(name: string, what: string): string {
  const n = name.trim();
  if (!n) throw new Error(`اكتب اسم ${what}`);
  return n;
}

/** Rewrites sort_order as 0..n-1 after moving one id up (-1) or down (+1). */
function moveInList<T extends { id: number; sortOrder: number }>(
  list: T[],
  id: number,
  delta: -1 | 1,
  write: (id: number, sortOrder: number) => void,
) {
  const from = list.findIndex((x) => x.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= list.length) return;
  [list[from], list[to]] = [list[to], list[from]];
  db.transaction(() => list.forEach((x, i) => x.sortOrder !== i && write(x.id, i)));
}

// ---------- Programs ----------

export function createProgram(name: string): number {
  return db.insert(programs).values({ name: requireName(name, 'النظام') }).returning({ id: programs.id }).get().id;
}

export function renameProgram(programId: number, name: string) {
  db.update(programs).set({ name: requireName(name, 'النظام') }).where(eq(programs.id, programId)).run();
}

/** Deletes the program with its days; past sessions keep their day name. */
export function deleteProgram(programId: number) {
  db.delete(programs).where(eq(programs.id, programId)).run();
}

// ---------- Days ----------

export function getProgramDays(programId: number) {
  return db
    .select({
      id: dayTemplates.id,
      name: dayTemplates.name,
      sortOrder: dayTemplates.sortOrder,
      exerciseCount: count(templateExercises.id),
    })
    .from(dayTemplates)
    .leftJoin(templateExercises, eq(templateExercises.dayTemplateId, dayTemplates.id))
    .where(eq(dayTemplates.programId, programId))
    .groupBy(dayTemplates.id)
    .orderBy(asc(dayTemplates.sortOrder), asc(dayTemplates.id))
    .all();
}

export function addDay(programId: number, name: string): number {
  const [{ last }] = db
    .select({ last: max(dayTemplates.sortOrder) })
    .from(dayTemplates)
    .where(eq(dayTemplates.programId, programId))
    .all();
  return db
    .insert(dayTemplates)
    .values({ programId, name: requireName(name, 'اليوم'), sortOrder: (last ?? -1) + 1 })
    .returning({ id: dayTemplates.id })
    .get().id;
}

export function getDayTemplate(dayId: number) {
  return db
    .select({ id: dayTemplates.id, name: dayTemplates.name, programId: dayTemplates.programId, programName: programs.name })
    .from(dayTemplates)
    .innerJoin(programs, eq(programs.id, dayTemplates.programId))
    .where(eq(dayTemplates.id, dayId))
    .get();
}

export function renameDay(dayId: number, name: string) {
  db.update(dayTemplates).set({ name: requireName(name, 'اليوم') }).where(eq(dayTemplates.id, dayId)).run();
}

export function deleteDay(dayId: number) {
  db.delete(dayTemplates).where(eq(dayTemplates.id, dayId)).run();
}

export function moveDay(programId: number, dayId: number, delta: -1 | 1) {
  moveInList(getProgramDays(programId), dayId, delta, (id, sortOrder) =>
    db.update(dayTemplates).set({ sortOrder }).where(eq(dayTemplates.id, id)).run(),
  );
}

// ---------- A day's exercise list (template: names and order only) ----------

export function getTemplateExercises(dayId: number) {
  return db
    .select({
      id: templateExercises.id,
      exerciseId: templateExercises.exerciseId,
      sortOrder: templateExercises.sortOrder,
      name: exercises.name,
      muscle: exercises.muscle,
    })
    .from(templateExercises)
    .innerJoin(exercises, eq(exercises.id, templateExercises.exerciseId))
    .where(eq(templateExercises.dayTemplateId, dayId))
    .orderBy(asc(templateExercises.sortOrder), asc(templateExercises.id))
    .all();
}

export function addTemplateExercise(dayId: number, exerciseId: number) {
  const [{ last }] = db
    .select({ last: max(templateExercises.sortOrder) })
    .from(templateExercises)
    .where(eq(templateExercises.dayTemplateId, dayId))
    .all();
  db.insert(templateExercises).values({ dayTemplateId: dayId, exerciseId, sortOrder: (last ?? -1) + 1 }).run();
}

export function removeTemplateExercise(templateExerciseId: number) {
  db.delete(templateExercises).where(eq(templateExercises.id, templateExerciseId)).run();
}

export function moveTemplateExercise(dayId: number, templateExerciseId: number, delta: -1 | 1) {
  moveInList(getTemplateExercises(dayId), templateExerciseId, delta, (id, sortOrder) =>
    db.update(templateExercises).set({ sortOrder }).where(eq(templateExercises.id, id)).run(),
  );
}

// ---------- Library: exercises ----------

/** Every exercise with how many pieces of equipment it has and how often it was logged. */
export function getLibraryExercises() {
  const usage = db
    .select({ exerciseId: sessionExercises.exerciseId, uses: count().as('uses') })
    .from(sessionExercises)
    .groupBy(sessionExercises.exerciseId)
    .as('usage');
  return db
    .select({
      id: exercises.id,
      name: exercises.name,
      muscle: exercises.muscle,
      kind: exercises.kind,
      variantCount: count(variants.id),
      uses: sql<number>`coalesce(max(${usage.uses}), 0)`.mapWith(Number),
    })
    .from(exercises)
    .leftJoin(variants, eq(variants.exerciseId, exercises.id))
    .leftJoin(usage, eq(usage.exerciseId, exercises.id))
    .groupBy(exercises.id)
    .orderBy(asc(exercises.muscle), asc(exercises.id))
    .all();
}

function exerciseUses(exerciseId: number): number {
  return db.select({ n: count() }).from(sessionExercises).where(eq(sessionExercises.exerciseId, exerciseId)).get()!.n;
}

export function createExercise(name: string, muscle: string, kind: ExerciseKind = 'reps'): number {
  try {
    return db
      .insert(exercises)
      .values({ name: requireName(name, 'التمرين'), muscle: muscle.trim() || null, kind })
      .returning({ id: exercises.id })
      .get().id;
  } catch (e) {
    return friendly(e, 'فيه تمرين بنفس الاسم');
  }
}

export function updateExercise(exerciseId: number, name: string, muscle: string) {
  try {
    db.update(exercises)
      .set({ name: requireName(name, 'التمرين'), muscle: muscle.trim() || null })
      .where(eq(exercises.id, exerciseId))
      .run();
  } catch (e) {
    friendly(e, 'فيه تمرين بنفس الاسم');
  }
}

/** Reps or time. Logged sets keep their numbers; only how the exercise is shown and entered changes. */
export function setExerciseKind(exerciseId: number, kind: ExerciseKind) {
  db.update(exercises).set({ kind }).where(eq(exercises.id, exerciseId)).run();
}

/** Only for exercises never logged; removing it also takes it out of the day templates. */
export function deleteExercise(exerciseId: number) {
  if (exerciseUses(exerciseId) > 0) throw new Error('التمرين ده متسجّل في السجل، فمش هينفع يتمسح. ممكن تشيله من الأيام بس.');
  db.delete(exercises).where(eq(exercises.id, exerciseId)).run();
}

// ---------- Library: equipment (variants) ----------

export function getExerciseVariants(exerciseId: number) {
  const usage = db
    .select({ variantId: sessionExercises.variantId, uses: count().as('uses') })
    .from(sessionExercises)
    .groupBy(sessionExercises.variantId)
    .as('usage');
  return db
    .select({
      id: variants.id,
      equipment: variants.equipment,
      defaultUnit: variants.defaultUnit,
      uses: usage.uses,
    })
    .from(variants)
    .leftJoin(usage, eq(usage.variantId, variants.id))
    .where(eq(variants.exerciseId, exerciseId))
    .orderBy(asc(variants.id))
    .all();
}

export function createVariant(exerciseId: number, equipment: string, defaultUnit: Unit) {
  try {
    db.insert(variants)
      .values({ exerciseId, equipment: requireName(equipment, 'الأداة'), defaultUnit })
      .run();
  } catch (e) {
    friendly(e, 'الأداة دي موجودة للتمرين ده');
  }
}

export function renameVariant(variantId: number, equipment: string) {
  try {
    db.update(variants).set({ equipment: requireName(equipment, 'الأداة') }).where(eq(variants.id, variantId)).run();
  } catch (e) {
    friendly(e, 'الأداة دي موجودة للتمرين ده');
  }
}

/** Default unit for next time; units already logged stay as they were. */
export function setVariantDefaultUnit(variantId: number, defaultUnit: Unit) {
  db.update(variants).set({ defaultUnit }).where(eq(variants.id, variantId)).run();
}

export function deleteVariant(variantId: number) {
  const used = db.select({ n: count() }).from(sessionExercises).where(eq(sessionExercises.variantId, variantId)).get()!.n;
  if (used > 0) throw new Error('الأداة دي متسجّل بيها مجموعات، فمش هينفع تتمسح.');
  db.delete(variants).where(eq(variants.id, variantId)).run();
}
