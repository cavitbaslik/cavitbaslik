import type { Executor } from '../driver';
import { getDb } from '../client';
import {
  baseRow,
  insertWithOutbox,
  updateWithOutbox,
  type BaseCols,
  type BaseRow,
  type Row,
} from '../write';

export type SegmentStatus =
  'recording' | 'queued' | 'transcribing' | 'summarizing' | 'summarized' | 'done' | 'failed';

export interface SegmentRow extends BaseRow {
  meeting_id: string;
  idx: number;
  start_ms: number;
  end_ms: number | null;
  audio_path: string | null;
  status: SegmentStatus;
  duration_ms: number | null;
  bytes: number | null;
  error: string | null;
  attempts: number;
  transcript_ready: number;
  transcript_json: string | null;
  report_json: string | null;
}

export interface SegmentInput {
  idx: number;
  startMs: number;
  endMs?: number | null;
  audioPath?: string | null;
  status?: SegmentStatus;
  durationMs?: number | null;
  bytes?: number | null;
}

export type SegmentPatch = Partial<Omit<SegmentRow, BaseCols | 'meeting_id'>>;

export const segmentsRepo = {
  async create(
    orgId: string,
    meetingId: string,
    input: SegmentInput,
    now: number = Date.now(),
  ): Promise<SegmentRow> {
    const row: SegmentRow = {
      ...baseRow(orgId, now),
      meeting_id: meetingId,
      idx: input.idx,
      start_ms: input.startMs,
      end_ms: input.endMs ?? null,
      audio_path: input.audioPath ?? null,
      status: input.status ?? 'recording',
      duration_ms: input.durationMs ?? null,
      bytes: input.bytes ?? null,
      error: null,
      attempts: 0,
      transcript_ready: 0,
      transcript_json: null,
      report_json: null,
    };
    const db = await getDb();
    await db.transaction((tx) => insertWithOutbox(tx, 'recording_segments', { ...row }));
    return row;
  },

  async getById(id: string): Promise<SegmentRow | null> {
    const db = await getDb();
    return db.get<SegmentRow>(
      'SELECT * FROM recording_segments WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
  },

  async update(id: string, patch: SegmentPatch, now: number = Date.now()): Promise<void> {
    const db = await getDb();
    await db.transaction((tx) =>
      updateWithOutbox(tx, 'recording_segments', id, { ...patch } as Row, now),
    );
  },

  /** Same as update but inside a caller-owned transaction (used for atomic commits). */
  updateIn(tx: Executor, id: string, patch: SegmentPatch, now: number): Promise<void> {
    return updateWithOutbox(tx, 'recording_segments', id, { ...patch } as Row, now);
  },

  async setStatus(
    id: string,
    status: SegmentStatus,
    extra: { error?: string | null } = {},
    now: number = Date.now(),
  ): Promise<void> {
    await segmentsRepo.update(id, { status, error: extra.error ?? null }, now);
  },

  async listByMeeting(meetingId: string): Promise<SegmentRow[]> {
    const db = await getDb();
    return db.all<SegmentRow>(
      'SELECT * FROM recording_segments WHERE meeting_id = ? AND deleted_at IS NULL ORDER BY idx, id',
      [meetingId],
    );
  },

  async listByStatus(statuses: SegmentStatus[]): Promise<SegmentRow[]> {
    const db = await getDb();
    return db.all<SegmentRow>(
      `SELECT * FROM recording_segments WHERE deleted_at IS NULL AND status IN (${statuses
        .map(() => '?')
        .join(',')}) ORDER BY meeting_id, idx, id`,
      statuses,
    );
  },

  /** Segments whose audio file still exists on disk (for storage accounting / cleanup). */
  async listWithAudio(): Promise<SegmentRow[]> {
    const db = await getDb();
    return db.all<SegmentRow>(
      'SELECT * FROM recording_segments WHERE deleted_at IS NULL AND audio_path IS NOT NULL ORDER BY created_at, id',
    );
  },
};
