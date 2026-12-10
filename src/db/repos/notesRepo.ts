import { getDb } from '../client';
import { baseRow, insertWithOutbox, type BaseRow } from '../write';

export interface NoteRow extends BaseRow {
  meeting_id: string;
  author_id: string | null;
  text: string;
  at_ms: number | null;
  is_bookmark: number;
}

export interface NoteInput {
  text: string;
  atMs?: number | null;
  isBookmark?: boolean;
  authorId?: string | null;
}

export const notesRepo = {
  async create(
    orgId: string,
    meetingId: string,
    input: NoteInput,
    now: number = Date.now(),
  ): Promise<NoteRow> {
    const row: NoteRow = {
      ...baseRow(orgId, now),
      meeting_id: meetingId,
      author_id: input.authorId ?? null,
      text: input.text,
      at_ms: input.atMs ?? null,
      is_bookmark: input.isBookmark ? 1 : 0,
    };
    const db = await getDb();
    await db.transaction((tx) => insertWithOutbox(tx, 'notes', { ...row }));
    return row;
  },

  async listByMeeting(meetingId: string): Promise<NoteRow[]> {
    const db = await getDb();
    return db.all<NoteRow>(
      'SELECT * FROM notes WHERE meeting_id = ? AND deleted_at IS NULL ORDER BY at_ms, created_at, id',
      [meetingId],
    );
  },
};
