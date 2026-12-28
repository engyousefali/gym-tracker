// Runs the app's real TypeScript modules in Node (24+, type stripping) against an in-memory SQLite:
//  - src/db/client → tests/test-client.mts (drizzle's better-sqlite3 driver over node:sqlite)
//  - expo-sqlite/kv-store → an in-memory map (globalThis.__kv)
//  - "@/x" and extensionless "./x" imports → .ts files; .json imports → modules
// Each test file runs in its own process (tests/run.mjs), so every file starts with an empty database.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\\/g, '/').replace(/\/$/, '');
const client = new URL('./test-client.mts', import.meta.url).href;
const KV =
  'data:text/javascript,' +
  encodeURIComponent(
    'const m = globalThis.__kv = new Map(); export default { getItemSync: k => m.get(k) ?? null, setItemSync: (k, v) => m.set(k, v), removeItemSync: k => m.delete(k) };',
  );

registerHooks({
  resolve: (spec, ctx, next) => {
    if (spec === './client' && ctx.parentURL?.includes('/src/db/')) return { url: client, shortCircuit: true };
    if (spec === 'expo-sqlite/kv-store') return { url: KV, shortCircuit: true };
    if (spec === 'better-sqlite3') return { url: 'data:text/javascript,export default class {}', shortCircuit: true };
    if (spec.startsWith('@/')) return { url: pathToFileURL(`${root}/src/${spec.slice(2)}.ts`).href, shortCircuit: true };
    if (spec.startsWith('./') && !/\.\w+$/.test(spec) && ctx.parentURL?.includes('/src/')) {
      return { url: new URL(`${spec}.ts`, ctx.parentURL).href, shortCircuit: true };
    }
    return next(spec, ctx);
  },
  load: (url, ctx, next) =>
    url.endsWith('.json')
      ? { format: 'module', source: `export default ${readFileSync(fileURLToPath(url), 'utf8')}`, shortCircuit: true }
      : next(url, ctx),
});

/** Imports a module from src/ by its path without extension, e.g. load('db/workout'). */
export const load = (path: string): Promise<any> => import(pathToFileURL(`${root}/src/${path}.ts`).href);

export const { db, raw } = await import(client);

export const count = (table: string): number => (raw.prepare(`select count(*) n from ${table}`).get() as any).n;
