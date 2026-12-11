import type { SqlDriver } from './driver';
import { openExpoDriver } from './expoDriver';
import { runMigrations } from './migrate';

let driver: SqlDriver | null = null;
let opening: Promise<SqlDriver> | null = null;

/** Single entry point for the database. Opens + migrates lazily on first use. */
export function getDb(): Promise<SqlDriver> {
  if (driver) return Promise.resolve(driver);
  opening ??= (async () => {
    const d = await openExpoDriver();
    await runMigrations(d);
    driver = d;
    return d;
  })();
  // Keep the shared promise until it settles; a failure clears it so the next call retries.
  opening.catch(() => {
    opening = null;
  });
  return opening;
}

/** Inject a driver (tests). Pass null to reset. Caller is responsible for migrating. */
export function setDb(d: SqlDriver | null): void {
  driver = d;
  opening = null;
}
