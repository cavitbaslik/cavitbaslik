import { getDb } from '../client';
import { baseRow, insertWithOutbox, updateWithOutbox, type BaseRow } from '../write';

export type MinutesStatus = 'draft' | 'approved' | 'distributed';

export interface MinutesRow extends BaseRow {
  meeting_id: string;
  status: MinutesStatus;
  content: string | null;
  version: number;
  approved_by: string | null;
  approved_at: number | null;
}

export type MinutesEvent = 'approve' | 'distribute';

/** draft -> approved -> distributed. Approved/distributed minutes are locked (never go back to draft). */
export function nextMinutesStatus(
  current: MinutesStatus,
  event: MinutesEvent,
): MinutesStatus | null {
  if (event === 'approve') return current === 'draft' ? 'approved' : null;
  return current === 'approved' || current === 'distributed' ? 'distributed' : null;
}

export const isMinutesEditable = (status: MinutesStatus): boolean => status === 'draft';

export const minutesRepo = {
  async getByMeeting(meetingId: string): Promise<MinutesRow | null> {
    const db = await getDb();
    return db.get<MinutesRow>(
      'SELECT * FROM minutes WHERE meeting_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1',
      [meetingId],
    );
  },

  async createDraft(
    orgId: string,
    meetingId: string,
    content: string,
    now: number = Date.now(),
  ): Promise<MinutesRow> {
    const row: MinutesRow = {
      ...baseRow(orgId, now),
      meeting_id: meetingId,
      status: 'draft',
      content,
      version: 1,
      approved_by: null,
      approved_at: null,
    };
    const db = await getDb();
    await db.transaction((tx) => insertWithOutbox(tx, 'minutes', { ...row }));
    return row;
  },

  /** Replaces the content of a DRAFT; throws `minutes_locked` otherwise. */
  async saveContent(id: string, content: string, now: number = Date.now()): Promise<MinutesRow> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const cur = await tx.get<MinutesRow>(
        'SELECT * FROM minutes WHERE id = ? AND deleted_at IS NULL',
        [id],
      );
      if (!cur) throw new Error('minutes_not_found');
      if (!isMinutesEditable(cur.status)) throw new Error('minutes_locked');
      await updateWithOutbox(tx, 'minutes', id, { content, version: cur.version + 1 }, now);
    });
    return (await db.get<MinutesRow>('SELECT * FROM minutes WHERE id = ?', [id]))!;
  },

  /** Owner approval. `approvedBy` is the approving user id. Throws `minutes_invalid_transition`. */
  async approve(id: string, approvedBy: string, now: number = Date.now()): Promise<MinutesRow> {
    return transition(id, 'approve', { approved_by: approvedBy, approved_at: now }, now);
  },

  async markDistributed(id: string, now: number = Date.now()): Promise<MinutesRow> {
    return transition(id, 'distribute', {}, now);
  },
};

async function transition(
  id: string,
  event: MinutesEvent,
  extra: { approved_by?: string; approved_at?: number },
  now: number,
): Promise<MinutesRow> {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const cur = await tx.get<MinutesRow>(
      'SELECT * FROM minutes WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!cur) throw new Error('minutes_not_found');
    const next = nextMinutesStatus(cur.status, event);
    if (!next) throw new Error('minutes_invalid_transition');
    if (next === cur.status) return; // distribute again: no-op
    await updateWithOutbox(tx, 'minutes', id, { status: next, ...extra }, now);
  });
  return (await db.get<MinutesRow>('SELECT * FROM minutes WHERE id = ?', [id]))!;
}
