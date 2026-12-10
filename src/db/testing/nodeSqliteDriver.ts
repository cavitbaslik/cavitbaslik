// Test-only in-memory driver on Node's built-in node:sqlite (no extra dependency; real FTS5).
import type { Executor, SqlDriver, SqlValue } from '../driver';

export function createMemoryDriver(): SqlDriver {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:');
  const exec: Executor = {
    async exec(sql) {
      db.exec(sql);
    },
    async run(sql, params: SqlValue[] = []) {
      const r = db.prepare(sql).run(...params);
      return { changes: Number(r.changes) };
    },
    async all<T>(sql: string, params: SqlValue[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    async get<T>(sql: string, params: SqlValue[] = []) {
      return (db.prepare(sql).get(...params) as T | undefined) ?? null;
    },
  };
  return {
    ...exec,
    async transaction<T>(fn: (tx: Executor) => Promise<T>): Promise<T> {
      db.exec('BEGIN');
      try {
        const r = await fn(exec);
        db.exec('COMMIT');
        return r;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    async close() {
      db.close();
    },
  };
}
