/** Segment length (spec §4.1). Tests and callers may override via SegmentRecorder options. */
export const SEGMENT_MS = 5 * 60 * 1000;

/**
 * Intended overlap between consecutive segments. NOT achievable with a single hardware
 * microphone on Android 10 (a second concurrent capture client is silenced), so the recorder
 * uses stop-start with a pre-prepared next recorder; the gap is only stop() + start().
 * Kept as a constant so Whisper-stage code can stitch with a tolerance.
 */
export const OVERLAP_MS = 0;

/** The next recorder is prepared this long before the boundary to minimise the gap. */
export const PREPARE_LEAD_MS = 3000;

export function shouldPrepareNext(
  segElapsedMs: number,
  segmentMs: number,
  leadMs = PREPARE_LEAD_MS,
) {
  return segElapsedMs >= Math.max(0, segmentMs - leadMs);
}

export function shouldRotate(segElapsedMs: number, segmentMs: number) {
  return segElapsedMs >= segmentMs;
}

/** Segments shorter than this carry no usable speech and are discarded. */
export const MIN_SEGMENT_MS = 500;

export function isUsableSegment(durationMs: number, bytes: number) {
  return durationMs >= MIN_SEGMENT_MS && bytes > 0;
}

/** Zero-based segment index that contains a given elapsed time (fixed-length approximation). */
export function segmentIndexAt(elapsedMs: number, segmentMs: number = SEGMENT_MS) {
  return Math.max(0, Math.floor(elapsedMs / segmentMs));
}
