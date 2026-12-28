// Stand-in for src/db/client.ts: drizzle's better-sqlite3 driver over node:sqlite, with every real
// migration applied. Same sync query API as the expo driver.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { drizzle } = await import(pathToFileURL(`${root}/node_modules/drizzle-orm/better-sqlite3/index.js`).href);
const schema = await import(pathToFileURL(`${root}/src/db/schema.ts`).href);

export const raw = new DatabaseSync(':memory:');
raw.exec('PRAGMA foreign_keys = ON;');
const dir = `${root}/src/db/migrations`;
for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  for (const stmt of readFileSync(`${dir}/${file}`, 'utf8').split('--> statement-breakpoint')) {
    if (stmt.trim()) raw.exec(stmt);
  }
}

const client = {
  prepare(sql: string) {
    const stmt = raw.prepare(sql);
    const rawStmt = raw.prepare(sql);
    rawStmt.setReturnArrays(true);
    return {
      run: (...p: any[]) => stmt.run(...p),
      all: (...p: any[]) => stmt.all(...p),
      get: (...p: any[]) => stmt.get(...p),
      raw: () => ({ all: (...p: any[]) => rawStmt.all(...p), get: (...p: any[]) => rawStmt.get(...p) }),
    };
  },
  transaction(fn: (tx: unknown) => unknown) {
    const wrap = (tx: unknown) => {
      raw.exec('BEGIN');
      try {
        const r = fn(tx);
        raw.exec('COMMIT');
        return r;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    };
    return { deferred: wrap, immediate: wrap, exclusive: wrap };
  },
};

export const DB_FILE = 'gym.db';
export const db = drizzle(client, { schema });
