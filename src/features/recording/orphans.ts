import { parseInProgressName } from './naming';
import type { FsEntry } from './types';

export interface Orphan {
  meetingId: string;
  idx: number;
  ext: string;
  entry: FsEntry;
}

/**
 * Finds in-progress recording files left behind by a crash/kill.
 * `activeNames` are file names currently owned by a live recorder and must be skipped.
 * Result is sorted by meeting then segment index.
 */
export function detectOrphans(
  files: FsEntry[],
  activeNames: ReadonlySet<string> = new Set(),
): Orphan[] {
  const out: Orphan[] = [];
  for (const entry of files) {
    if (activeNames.has(entry.name)) continue;
    const p = parseInProgressName(entry.name);
    if (p) out.push({ ...p, entry });
  }
  return out.sort((a, b) => a.meetingId.localeCompare(b.meetingId) || a.idx - b.idx);
}

/** Duration estimate from file size for constant-bitrate AAC. */
export function estimateDurationMs(bytes: number, bitRate: number) {
  if (bytes <= 0 || bitRate <= 0) return 0;
  return Math.round((bytes * 8 * 1000) / bitRate);
}
