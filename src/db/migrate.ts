import type { SqlDriver } from './driver';
import { MIGRATIONS, type Migration } from './schema';

export function validateMigrations(list: Migration[]): void {
  list.forEach((m, i) => {
    if (m.version !== i + 1) {
      throw new Error(
        `Migration versions must be consecutive from 1 (got ${m.version} at index ${i})`,
      );
    }
  });
}

export async function getUserVersion(db: SqlDriver): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** Applies pending migrations in order, each in its own transaction. Returns applied versions. */
export async function runMigrations(
  db: SqlDriver,
  list: Migration[] = MIGRATIONS,
): Promise<number[]> {
  validateMigrations(list);
  const current = await getUserVersion(db);
  const latest = list.length;
  if (current > latest) {
    throw new Error(`Database version ${current} is newer than app schema ${latest}`);
  }
  const applied: number[] = [];
  for (const m of list.filter((x) => x.version > current)) {
    await db.transaction(async (tx) => {
      for (const sql of m.statements) await tx.exec(sql);
      await tx.exec(`PRAGMA user_version = ${m.version}`);
    });
    applied.push(m.version);
  }
  return applied;
}
