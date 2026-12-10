// Minimal async SQL driver abstraction. Production: expo-sqlite adapter; tests: node:sqlite adapter.
export type SqlValue = string | number | null;

export interface Executor {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  get<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
}

export interface SqlDriver extends Executor {
  /** Runs fn in one transaction; rolls back if fn throws. */
  transaction<T>(fn: (tx: Executor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
