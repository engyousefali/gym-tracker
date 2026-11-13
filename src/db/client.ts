import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

export const DB_FILE = 'gym.db';

const sqlite = openDatabaseSync(DB_FILE, { enableChangeListener: true });

// SQLite ignores foreign keys (and ON DELETE CASCADE) unless enabled per connection.
sqlite.execSync('PRAGMA foreign_keys = ON;');
sqlite.execSync('PRAGMA journal_mode = WAL;');

export const db = drizzle(sqlite, { schema });
export type Db = typeof db;
