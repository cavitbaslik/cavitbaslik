import { getDb } from '../client';
import {
  baseRow,
  insertWithOutbox,
  softDeleteWithOutbox,
  updateWithOutbox,
  type BaseCols,
  type BaseRow,
} from '../write';

export interface ParticipantRow extends BaseRow {
  meeting_id: string;
  user_id: string | null;
  name: string;
  email: string | null;
  role: string;
}

export interface ParticipantInput {
  name: string;
  userId?: string | null;
  email?: string | null;
  role?: string;
}

export type ParticipantPatch = Partial<Omit<ParticipantRow, BaseCols | 'meeting_id'>>;

const toRow = (
  orgId: string,
  meetingId: string,
  p: ParticipantInput,
  now: number,
): ParticipantRow => ({
  ...baseRow(orgId, now),
  meeting_id: meetingId,
  user_id: p.userId ?? null,
  name: p.name,
  email: p.email ?? null,
  role: p.role ?? 'attendee',
});

export const participantsRepo = {
  async create(
    orgId: string,
    meetingId: string,
    input: ParticipantInput,
    now: number = Date.now(),
  ): Promise<ParticipantRow> {
    const row = toRow(orgId, meetingId, input, now);
    const db = await getDb();
    await db.transaction((tx) => insertWithOutbox(tx, 'participants', { ...row }));
    return row;
  },

  /** Adds several participants in a single transaction. */
  async createMany(
    orgId: string,
    meetingId: string,
    inputs: ParticipantInput[],
    now: number = Date.now(),
  ): Promise<ParticipantRow[]> {
    const rows = inputs.map((p) => toRow(orgId, meetingId, p, now));
    const db = await getDb();
    await db.transaction(async (tx) => {
      for (const r of rows) await insertWithOutbox(tx, 'participants', { ...r });
    });
    return rows;
  },

  async update(id: string, patch: ParticipantPatch, now: number = Date.now()): Promise<void> {
    const db = await getDb();
    await db.transaction((tx) =>
      updateWithOutbox(tx, 'participants', id, { ...patch } as never, now),
    );
  },

  async listByMeeting(meetingId: string): Promise<ParticipantRow[]> {
    const db = await getDb();
    return db.all<ParticipantRow>(
      'SELECT * FROM participants WHERE meeting_id = ? AND deleted_at IS NULL ORDER BY created_at, id',
      [meetingId],
    );
  },

  async softDelete(id: string, now: number = Date.now()): Promise<void> {
    const db = await getDb();
    await db.transaction((tx) => softDeleteWithOutbox(tx, 'participants', id, now));
  },
};
