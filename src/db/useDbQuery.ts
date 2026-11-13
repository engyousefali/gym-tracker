import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useState, type DependencyList } from 'react';

import { DB_FILE } from './client';

/**
 * Runs a synchronous Drizzle query and re-runs it after any write to the app database.
 * (drizzle's useLiveQuery only watches the query's main table, which misses joins.)
 */
export function useDbQuery<T>(run: () => T, deps: DependencyList): T {
  const [result, setResult] = useState(run);

  useEffect(() => {
    setResult(run());
    const sub = addDatabaseChangeListener(({ databaseFilePath }) => {
      // Ignore other SQLite files, e.g. the kv-store behind the persisted workout store.
      if (databaseFilePath.endsWith(DB_FILE)) setResult(run());
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return result;
}
