import type { Executor, SqlDriver, SqlValue } from './driver';
import { Mutex, retryBusy } from './mutex';

export const BUSY_TIMEOUT_MS = 5000;

// Structural subset of expo-sqlite's SQLiteDatabase (keeps this file free of a static import).
interface ExpoDbLike {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<{ changes: number }>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: SqlValue[]): Promise<T | null>;
  closeAsync(): Promise<void>;
}
interface ExpoDbWithTx extends ExpoDbLike {
  withExclusiveTransactionAsync(fn: (txn: ExpoDbLike) => Promise<void>): Promise<void>;
}

const wrap = (db: ExpoDbLike): Executor => ({
  exec: (sql) => db.execAsync(sql),
  run: (sql, params = []) => db.runAsync(sql, params),
  all: (sql, params = []) => db.getAllAsync(sql, params),
  get: async (sql, params = []) => (await db.getFirstAsync(sql, params)) ?? null,
});

export function createExpoDriver(db: ExpoDbWithTx): SqlDriver {
  // All writes (plain statements and transactions) share one queue. Reads bypass it (WAL).
  // withExclusiveTransactionAsync uses a separate connection, so without this queue it would
  // race with plain writes on the main connection -> "database is locked".
  const writes = new Mutex();
  const base = wrap(db);
  const queued = <T>(fn: () => Promise<T>) => writes.run(() => retryBusy(fn));
  return {
    ...base,
    exec: (sql) => queued(() => base.exec(sql)),
    run: (sql, params) => queued(() => base.run(sql, params)),
    transaction<T>(fn: (tx: Executor) => Promise<T>): Promise<T> {
      return queued(async () => {
        let result!: T;
        await db.withExclusiveTransactionAsync(async (txn) => {
          await txn.execAsync(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS};`);
          result = await fn(wrap(txn));
        });
        return result;
      });
    },
    close: () => db.closeAsync(),
  };
}

export const DB_NAME = 'moment.db';

export async function openExpoDriver(name: string = DB_NAME): Promise<SqlDriver> {
  const SQLite = await import('expo-sqlite');
  // TODO(security): SQLCipher encryption is out of scope for Faz 1.
  const db = await SQLite.openDatabaseAsync(name);
  await db.execAsync(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS};`);
  await retryBusy(() => db.execAsync('PRAGMA journal_mode = WAL;'));
  return createExpoDriver(db as unknown as ExpoDbWithTx);
}
