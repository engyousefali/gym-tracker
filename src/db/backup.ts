import { db } from './client';
import journal from './migrations/meta/_journal.json';
import {
  dayTemplates,
  exercises,
  programs,
  sessionExercises,
  sessions,
  sets,
  templateExercises,
  variants,
} from './schema';

// Parents before children: insert in this order, delete in reverse.
const TABLES = {
  exercises,
  variants,
  programs,
  dayTemplates,
  templateExercises,
  sessions,
  sessionExercises,
  sets,
} as const;
type TableName = keyof typeof TABLES;

const SCHEMA_VERSION = journal.entries.length;

export type Backup = {
  app: 'gym-tracker';
  format: 1;
  schemaVersion: number;
  exportedAt: string;
  tables: Record<TableName, Record<string, unknown>[]>;
};

/** Every table, rows as Drizzle returns them (ids kept, so references stay valid). */
export function buildBackup(): Backup {
  const tables = {} as Backup['tables'];
  for (const [name, table] of Object.entries(TABLES) as [TableName, (typeof TABLES)[TableName]][]) {
    tables[name] = db.select().from(table).all() as Record<string, unknown>[];
  }
  return { app: 'gym-tracker', format: 1, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), tables };
}

export function backupSummary(b: Backup) {
  return { sessions: b.tables.sessions.length, sets: b.tables.sets.length, exercises: b.tables.exercises.length };
}

/** Checks a parsed JSON file is a backup this app version can restore. Throws an Arabic message otherwise. */
export function validateBackup(data: unknown): Backup {
  const b = data as Partial<Backup> | null;
  if (!b || b.app !== 'gym-tracker' || b.format !== 1 || typeof b.tables !== 'object' || !b.tables) {
    throw new Error('الملف ده مش نسخة احتياطية من التطبيق');
  }
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION) {
    throw new Error('النسخة دي من إصدار أحدث من التطبيق. حدّث التطبيق الأول');
  }
  for (const name of Object.keys(TABLES) as TableName[]) {
    if (!Array.isArray(b.tables[name])) throw new Error(`النسخة ناقصة جدول ${name}`);
  }
  return b as Backup;
}

/** Replaces ALL data with the backup, in one transaction (nothing changes if any row fails). */
export function restoreBackup(backup: Backup) {
  const names = Object.keys(TABLES) as TableName[];
  db.transaction((tx) => {
    for (const name of [...names].reverse()) tx.delete(TABLES[name]).run();
    for (const name of names) {
      const rows = backup.tables[name];
      // Chunks keep each INSERT under SQLite's bound-parameter limit.
      for (let i = 0; i < rows.length; i += 100) {
        tx.insert(TABLES[name])
          .values(rows.slice(i, i + 100) as never[])
          .run();
      }
    }
  });
}
