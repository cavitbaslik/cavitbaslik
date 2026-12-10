// Pure helpers for presenting recording segments (list on the meeting detail screen).
import type { SegmentStatus } from '@/db';

export const SEGMENT_STATUS_KEYS = [
  'recording',
  'queued',
  'transcribing',
  'summarizing',
  'summarized',
  'done',
  'failed',
] as const satisfies readonly SegmentStatus[];

/** Size in megabytes with one decimal, Turkish decimal comma ("1,4 MB"). Null/invalid -> "—". */
export function formatMegabytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return '—';
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function canRetry(status: SegmentStatus): boolean {
  return status === 'failed';
}
