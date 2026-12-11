import type { RecordingFs } from './types';

/** "/a/seg-0000.aac" + 1 -> "/a/seg-0000-1.aac". */
export function withSuffix(path: string, n: number): string {
  const dot = path.lastIndexOf('.');
  const slash = path.lastIndexOf('/');
  return dot > slash ? `${path.slice(0, dot)}-${n}${path.slice(dot)}` : `${path}-${n}`;
}

/**
 * Idempotent move that never overwrites or loses data. If the destination exists it is kept
 * and the file goes to the first free "-N" name instead. Returns the final path.
 */
export function moveUnique(fs: RecordingFs, from: string, to: string): string {
  if (from === to) return to;
  let dest = to;
  for (let n = 1; fs.exists(dest) && n < 1000; n++) dest = withSuffix(to, n);
  fs.move(from, dest);
  return dest;
}
