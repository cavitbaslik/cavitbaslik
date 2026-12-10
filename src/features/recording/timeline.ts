import type { ClosedSegment } from './types';

export type TimelineStatus =
  'recording' | 'queued' | 'transcribing' | 'reporting' | 'done' | 'error';

export interface TimelineItem {
  idx: number;
  startMs: number;
  durationMs: number | null;
  status: TimelineStatus;
}

/** Closed segments are 'queued' until the AI pipeline (later phase) updates them. */
export function buildTimeline(
  closed: readonly ClosedSegment[],
  current: { idx: number; startMs: number } | null,
): TimelineItem[] {
  const items: TimelineItem[] = closed.map((s) => ({
    idx: s.idx,
    startMs: s.startMs,
    durationMs: s.durationMs,
    status: 'queued',
  }));
  if (current)
    items.push({
      idx: current.idx,
      startMs: current.startMs,
      durationMs: null,
      status: 'recording',
    });
  return items.sort((a, b) => a.idx - b.idx);
}
