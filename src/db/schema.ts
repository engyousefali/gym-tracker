import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const UNITS = ['kg', 'plates'] as const;
export type Unit = (typeof UNITS)[number];

export const SESSION_SOURCES = ['live', 'manual', 'imported'] as const;
export type SessionSource = (typeof SESSION_SOURCES)[number];

// How an exercise is measured: weight × reps, or a duration (cardio, plank).
export const EXERCISE_KINDS = ['reps', 'time'] as const;
export type ExerciseKind = (typeof EXERCISE_KINDS)[number];

// ---------- Library ----------

export const exercises = sqliteTable(
  'exercises',
  {
    id: integer('id').primaryKey(),
    name: text('name').notNull(), // صدر مستوي
    muscle: text('muscle'), // صدر
    kind: text('kind', { enum: EXERCISE_KINDS }).notNull().default('reps'),
  },
  (t) => [uniqueIndex('exercises_name_unique').on(t.name)],
);

// An exercise done with one piece of equipment. Sets belong to a variant, never to the bare exercise.
export const variants = sqliteTable(
  'variants',
  {
    id: integer('id').primaryKey(),
    exerciseId: integer('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    equipment: text('equipment').notNull(), // بار / دمبل / كابل / ماكينة
    defaultUnit: text('default_unit', { enum: UNITS }).notNull().default('kg'),
  },
  (t) => [uniqueIndex('variants_exercise_equipment_unique').on(t.exerciseId, t.equipment)],
);

// ---------- Templates (exercise list and order only: no sets, reps, equipment or unit) ----------

export const programs = sqliteTable('programs', {
  id: integer('id').primaryKey(),
  name: text('name').notNull(), // أماميات / خلفيات
});

export const dayTemplates = sqliteTable('day_templates', {
  id: integer('id').primaryKey(),
  programId: integer('program_id')
    .notNull()
    .references(() => programs.id, { onDelete: 'cascade' }),
  name: text('name').notNull(), // أماميات
  sortOrder: integer('sort_order').notNull().default(0),
});

export const templateExercises = sqliteTable('template_exercises', {
  id: integer('id').primaryKey(),
  dayTemplateId: integer('day_template_id')
    .notNull()
    .references(() => dayTemplates.id, { onDelete: 'cascade' }),
  exerciseId: integer('exercise_id')
    .notNull()
    .references(() => exercises.id, { onDelete: 'cascade' }),
  sortOrder: integer('sort_order').notNull().default(0),
});

// ---------- What actually happened ----------

export const sessions = sqliteTable(
  'sessions',
  {
    id: integer('id').primaryKey(),
    date: text('date').notNull(), // local date, YYYY-MM-DD
    dayTemplateId: integer('day_template_id').references(() => dayTemplates.id, {
      onDelete: 'set null',
    }),
    dayName: text('day_name'), // kept so history survives template edits
    startedAt: text('started_at'), // ISO timestamp
    endedAt: text('ended_at'), // NULL while the workout is in progress
    durationSeconds: integer('duration_seconds'),
    source: text('source', { enum: SESSION_SOURCES }).notNull().default('live'),
    notes: text('notes'),
  },
  (t) => [index('sessions_date_idx').on(t.date)],
);

// Copy of the day's template exercises; every in-workout edit touches these rows only.
export const sessionExercises = sqliteTable(
  'session_exercises',
  {
    id: integer('id').primaryKey(),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    exerciseId: integer('exercise_id')
      .notNull()
      .references(() => exercises.id),
    variantId: integer('variant_id').references(() => variants.id), // equipment picked today
    unit: text('unit', { enum: UNITS }).notNull().default('kg'),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [
    index('session_exercises_session_idx').on(t.sessionId),
    index('session_exercises_variant_idx').on(t.variantId),
    index('session_exercises_exercise_idx').on(t.exerciseId),
  ],
);

export const sets = sqliteTable(
  'sets',
  {
    id: integer('id').primaryKey(),
    sessionExerciseId: integer('session_exercise_id')
      .notNull()
      .references(() => sessionExercises.id, { onDelete: 'cascade' }),
    setNumber: integer('set_number').notNull(),
    weight: real('weight'),
    reps: integer('reps'),
    restSeconds: integer('rest_seconds'), // rest before this set; NULL for the first set
    durationSeconds: integer('duration_seconds'), // timed exercises (kind = 'time')
  },
  (t) => [index('sets_session_exercise_idx').on(t.sessionExerciseId)],
);

export type Exercise = typeof exercises.$inferSelect;
export type Variant = typeof variants.$inferSelect;
export type Program = typeof programs.$inferSelect;
export type DayTemplate = typeof dayTemplates.$inferSelect;
export type TemplateExercise = typeof templateExercises.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type SessionExercise = typeof sessionExercises.$inferSelect;
export type WorkoutSet = typeof sets.$inferSelect;
