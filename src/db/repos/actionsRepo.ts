import { getDb } from '../client';
import type { SqlValue } from '../driver';
import {
  baseRow,
  insertWithOutbox,
  softDeleteWithOutbox,
  updateWithOutbox,
  type BaseCols,
  type BaseRow,
} from '../write';

export type ActionStatus = 'open' | 'in_progress' | 'done';

export interface ActionRow extends BaseRow {
  meeting_id: string | null;
  title: string;
  owner_id: string | null;
  due: number | null;
  status: ActionStatus;
}

export interface ActionInput {
  orgId: string;
  title: string;
  meetingId?: string | null;
  ownerId?: string | null;
  due?: number | null;
  status?: ActionStatus;
}

export type ActionPatch = Partial<Omit<ActionRow, BaseCols>>;

/** assigned = open/in_progress; due_soon = open and due within dueSoonMs; overdue = open and past due. */
export type ActionView = 'all' | 'open' | 'due_soon' | 'overdue' | 'done';
export interface ActionFilter {
  orgId: string;
  ownerId?: string;
  meetingId?: string;
  view?: ActionView;
  now?: number;
  dueSoonMs?: number;
  limit?: number;
  offset?: number;
}

const DAY = 86_400_000;

export function buildActionListQuery(f: ActionFilter): { sql: string; params: SqlValue[] } {
  const now = f.now ?? Date.now();
  const where = ['a.org_id = ?', 'a.deleted_at IS NULL'];
  const params: SqlValue[] = [f.orgId];
  if (f.ownerId) {
    where.push('a.owner_id = ?');
    params.push(f.ownerId);
  }
  if (f.meetingId) {
    where.push('a.meeting_id = ?');
    params.push(f.meetingId);
  }
  switch (f.view ?? 'all') {
    case 'open':
      where.push("a.status <> 'done'");
      break;
    case 'done':
      where.push("a.status = 'done'");
      break;
    case 'overdue':
      where.push("a.status <> 'done' AND a.due IS NOT NULL AND a.due < ?");
      params.push(now);
      break;
    case 'due_soon':
      where.push("a.status <> 'done' AND a.due IS NOT NULL AND a.due >= ? AND a.due <= ?");
      params.push(now, now + (f.dueSoonMs ?? 3 * DAY));
      break;
  }
  let sql = `SELECT a.* FROM actions a WHERE ${where.join(' AND ')} ORDER BY (a.due IS NULL), a.due ASC, a.created_at DESC, a.id`;
  if (f.limit !== undefined) {
    sql += ' LIMIT ? OFFSET ?';
    params.push(f.limit, f.offset ?? 0);
  }
  return { sql, params };
}

export const actionsRepo = {
  async create(input: ActionInput, now: number = Date.now()): Promise<ActionRow> {
    const row: ActionRow = {
      ...baseRow(input.orgId, now),
      meeting_id: input.meetingId ?? null,
      title: input.title,
      owner_id: input.ownerId ?? null,
      due: input.due ?? null,
      status: input.status ?? 'open',
    };
    const db = await getDb();
    await db.transaction((tx) => insertWithOutbox(tx, 'actions', { ...row }));
    return row;
  },

  async getById(id: string): Promise<ActionRow | null> {
    const db = await getDb();
    return db.get<ActionRow>('SELECT * FROM actions WHERE id = ? AND deleted_at IS NULL', [id]);
  },

  async update(
    id: string,
    patch: ActionPatch,
    now: number = Date.now(),
  ): Promise<ActionRow | null> {
    const db = await getDb();
    await db.transaction((tx) => updateWithOutbox(tx, 'actions', id, { ...patch } as never, now));
    return actionsRepo.getById(id);
  },

  async list(filter: ActionFilter): Promise<ActionRow[]> {
    const db = await getDb();
    const { sql, params } = buildActionListQuery(filter);
    return db.all<ActionRow>(sql, params);
  },

  async softDelete(id: string, now: number = Date.now()): Promise<void> {
    const db = await getDb();
    await db.transaction((tx) => softDeleteWithOutbox(tx, 'actions', id, now));
  },
};
