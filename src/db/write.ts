// The only place that builds INSERT/UPDATE SQL for synced tables; every write also lands in the outbox (same transaction).
import type { Executor, SqlValue } from './driver';

export const SYNCED_TABLES = [
  'orgs',
  'users',
  'teams',
  'team_members',
  'meetings',
  'participants',
  'notes',
  'actions',
  'minutes',
  'recording_segments',
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export type Row = Record<string, SqlValue>;
export type BaseCols = 'id' | 'org_id' | 'created_at' | 'updated_at' | 'deleted_at';
export interface BaseRow {
  id: string;
  org_id: string;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export function uuid(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  // TODO: expo-crypto based generator for Hermes if randomUUID is unavailable.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const IDENT = /^[a-z_][a-z0-9_]*$/;
function assertIdents(keys: string[]): void {
  for (const k of keys) if (!IDENT.test(k)) throw new Error(`Invalid column name: ${k}`);
}

export async function enqueueOutbox(
  tx: Executor,
  entity: string,
  entityId: string,
  orgId: string,
  op: 'insert' | 'update' | 'delete',
  payload: Row,
  now: number,
): Promise<void> {
  await tx.run(
    `INSERT INTO outbox (id, org_id, created_at, updated_at, entity, entity_id, op, payload)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [uuid(), orgId, now, now, entity, entityId, op, JSON.stringify(payload)],
  );
}

export async function insertWithOutbox(tx: Executor, table: SyncedTable, row: Row): Promise<void> {
  const keys = Object.keys(row);
  assertIdents(keys);
  await tx.run(
    `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
    keys.map((k) => row[k]),
  );
  await enqueueOutbox(
    tx,
    table,
    String(row.id),
    String(row.org_id),
    'insert',
    row,
    Number(row.updated_at),
  );
}

export async function updateWithOutbox(
  tx: Executor,
  table: SyncedTable,
  id: string,
  patch: Row,
  now: number,
): Promise<void> {
  const existing = await tx.get<{ org_id: string }>(
    `SELECT org_id FROM ${table} WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  if (!existing) throw new Error(`${table}/${id} not found`);
  const keys = Object.keys(patch).filter((k) => patch[k] !== undefined);
  assertIdents(keys);
  const full: Row = { ...patch, updated_at: now };
  const cols = [...keys.filter((k) => k !== 'updated_at'), 'updated_at'];
  await tx.run(`UPDATE ${table} SET ${cols.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [
    ...cols.map((k) => full[k]),
    id,
  ]);
  await enqueueOutbox(tx, table, id, existing.org_id, 'update', { id, ...full }, now);
}

export async function softDeleteWithOutbox(
  tx: Executor,
  table: SyncedTable,
  id: string,
  now: number,
): Promise<void> {
  const existing = await tx.get<{ org_id: string }>(
    `SELECT org_id FROM ${table} WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  if (!existing) throw new Error(`${table}/${id} not found`);
  await tx.run(`UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE id = ?`, [now, now, id]);
  await enqueueOutbox(
    tx,
    table,
    id,
    existing.org_id,
    'delete',
    { id, deleted_at: now, updated_at: now },
    now,
  );
}

export function baseRow(orgId: string, now: number, id: string = uuid()): BaseRow {
  return { id, org_id: orgId, created_at: now, updated_at: now, deleted_at: null };
}
