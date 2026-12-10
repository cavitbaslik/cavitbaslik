// Persists a closed segment (DB row, status 'queued') and hands it to the processing queue.
import { meetingsRepo, notesRepo, segmentsRepo } from '@/db';

import type { ClosedSegment } from './types';

export type Enqueue = (segmentId: string) => Promise<unknown>;

/**
 * Idempotent per (meeting, idx, audio path): recovered orphans or a repeated callback never
 * create duplicate rows. Returns the segment id, or null when the meeting no longer exists.
 */
export async function registerClosedSegment(
  segment: ClosedSegment & { meetingId: string },
  enqueue: Enqueue,
): Promise<string | null> {
  const meeting = await meetingsRepo.getById(segment.meetingId);
  if (!meeting) return null;
  const existing = (await segmentsRepo.listByMeeting(segment.meetingId)).find(
    (s) => s.idx === segment.idx && s.audio_path === segment.path,
  );
  const id =
    existing?.id ??
    (
      await segmentsRepo.create(meeting.org_id, segment.meetingId, {
        idx: segment.idx,
        startMs: segment.startMs,
        endMs: segment.startMs + segment.durationMs,
        audioPath: segment.path,
        status: 'queued',
        durationMs: segment.durationMs,
        bytes: segment.bytes,
      })
    ).id;
  // Processing runs in the background; the caller must not wait for it.
  void enqueue(id).catch((e) => console.warn('[recording] enqueue failed', e));
  return id;
}

/** Writes a note or bookmark made during recording into the notes table. */
export async function persistMark(
  meetingId: string,
  mark: { kind: 'note' | 'bookmark'; text: string; atMs: number },
): Promise<void> {
  const meeting = await meetingsRepo.getById(meetingId);
  if (!meeting) return;
  await notesRepo.create(meeting.org_id, meetingId, {
    text: mark.text,
    atMs: mark.atMs,
    isBookmark: mark.kind === 'bookmark',
  });
}
