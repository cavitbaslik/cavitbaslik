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

export type MeetingStatus = 'planned' | 'recording' | 'processing' | 'ready' | 'done';
export type MeetingEngine = 'local' | 'gemini';
export type LocationMode = 'in_person' | 'online';

export interface MeetingRow extends BaseRow {
  title: string;
  type: string;
  status: MeetingStatus;
  engine: MeetingEngine;
  scheduled_at: number | null;
  location_mode: LocationMode;
  project: string | null;
  agenda: string | null;
  destroy_at: number | null;
  team_id: string | null;
  owner_id: string | null;
}

export interface MeetingInput {
  orgId: string;
  title: string;
  type?: string;
  status?: MeetingStatus;
  engine?: MeetingEngine;
  scheduledAt?: number | null;
  locationMode?: LocationMode;
  project?: string | null;
  agenda?: string | null;
  destroyAt?: number | null;
  teamId?: string | null;
  ownerId?: string | null;
}

export type MeetingPatch = Partial<Omit<MeetingRow, BaseCols>>;

export type MeetingScope = 'upcoming' | 'past' | 'all';
export interface MeetingFilter {
  orgId: string;
  scope?: MeetingScope;
  teamId?: string;
  type?: string;
  /** Matches title/project/agenda (LIKE) and transcript text (FTS5). */
  search?: string;
  now?: number;
  limit?: number;
  offset?: number;
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Builds a safe FTS5 prefix query from free text; null if nothing searchable. */
export function toFtsQuery(text: string): string | null {
  const tokens = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return tokens.length ? tokens.map((t) => `"${t}"*`).join(' ') : null;
}

export function buildMeetingListQuery(f: MeetingFilter): { sql: string; params: SqlValue[] } {
  const now = f.now ?? Date.now();
  const scope = f.scope ?? 'all';
  const where: string[] = ['m.org_id = ?', 'm.deleted_at IS NULL'];
  const params: SqlValue[] = [f.orgId];
  const when = 'COALESCE(m.scheduled_at, m.created_at)';
  if (scope === 'upcoming') {
    where.push(`m.status = 'planned' AND ${when} >= ?`);
    params.push(now);
  } else if (scope === 'past') {
    where.push(`(m.status <> 'planned' OR ${when} < ?)`);
    params.push(now);
  }
  if (f.teamId) {
    where.push('m.team_id = ?');
    params.push(f.teamId);
  }
  if (f.type) {
    where.push('m.type = ?');
    params.push(f.type);
  }
  const q = f.search?.trim();
  if (q) {
    const like = `%${escapeLike(q)}%`;
    let clause = `(m.title LIKE ? ESCAPE '\\' OR m.project LIKE ? ESCAPE '\\' OR m.agenda LIKE ? ESCAPE '\\'`;
    params.push(like, like, like);
    const fts = toFtsQuery(q);
    if (fts) {
      clause +=
        ' OR m.id IN (SELECT meeting_id FROM transcript_segments WHERE transcript_segments MATCH ? AND deleted_at IS NULL)';
      params.push(fts);
    }
    where.push(`${clause})`);
  }
  const order = scope === 'upcoming' ? 'ASC' : 'DESC';
  let sql = `SELECT m.* FROM meetings m WHERE ${where.join(' AND ')} ORDER BY ${when} ${order}, m.id`;
  if (f.limit !== undefined) {
    sql += ' LIMIT ? OFFSET ?';
    params.push(f.limit, f.offset ?? 0);
  }
  return { sql, params };
}

export const meetingsRepo = {
  async create(input: MeetingInput, now: number = Date.now()): Promise<MeetingRow> {
    const row: MeetingRow = {
      ...baseRow(input.orgId, now),
      title: input.title,
      type: input.type ?? 'other',
      status: input.status ?? 'planned',
      engine: input.engine ?? 'local',
      scheduled_at: input.scheduledAt ?? null,
      location_mode: input.locationMode ?? 'in_person',
      project: input.project ?? null,
      agenda: input.agenda ?? null,
      destroy_at: input.destroyAt ?? null,
      team_id: input.teamId ?? null,
      owner_id: input.ownerId ?? null,
    };
    const db = await getDb();
    await db.transaction((tx) => insertWithOutbox(tx, 'meetings', { ...row }));
    return row;
  },

  async getById(id: string): Promise<MeetingRow | null> {
    const db = await getDb();
    return db.get<MeetingRow>('SELECT * FROM meetings WHERE id = ? AND deleted_at IS NULL', [id]);
  },

  async update(
    id: string,
    patch: MeetingPatch,
    now: number = Date.now(),
  ): Promise<MeetingRow | null> {
    const db = await getDb();
    await db.transaction((tx) => updateWithOutbox(tx, 'meetings', id, { ...patch } as never, now));
    return meetingsRepo.getById(id);
  },

  async list(filter: MeetingFilter): Promise<MeetingRow[]> {
    const db = await getDb();
    const { sql, params } = buildMeetingListQuery(filter);
    return db.all<MeetingRow>(sql, params);
  },

  async softDelete(id: string, now: number = Date.now()): Promise<void> {
    const db = await getDb();
    await db.transaction((tx) => softDeleteWithOutbox(tx, 'meetings', id, now));
  },
};
