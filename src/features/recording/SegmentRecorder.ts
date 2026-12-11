import { moveUnique } from './fsSafe';
import { inProgressBaseName, joinPath, meetingRecordingDir, segmentFileName } from './naming';
import { detectOrphans, estimateDurationMs } from './orphans';
import { SEGMENT_MS, isUsableSegment, shouldPrepareNext, shouldRotate } from './segmentPlan';
import type {
  AudioRecorderLike,
  CanStartResult,
  ClosedSegment,
  RecorderBackend,
  RecorderSnapshot,
  RecordingFs,
  SegmentClosedHandler,
} from './types';

export interface SegmentRecorderOptions {
  backend: RecorderBackend;
  fs: RecordingFs;
  /** documentDirectory/recordings (no trailing slash needed). */
  recordingsRoot: string;
  /** Directory where the backend writes in-progress files (scanned by recoverOrphans). */
  inProgressDir: string;
  onSegmentClosed: SegmentClosedHandler;
  /** Permission + free-space pre-check. */
  canStart: () => Promise<CanStartResult>;
  onTick?: (snapshot: RecorderSnapshot) => void;
  onError?: (error: unknown) => void;
  segmentMs?: number;
  tickMs?: number;
}

interface Live {
  recorder: AudioRecorderLike;
  idx: number;
  baseName: string;
  startMs: number;
}

/**
 * Records a meeting as consecutive segments (default 5 min).
 *
 * Boundary strategy: a 2 s overlap is not possible (one microphone, Android 10 silences a
 * second concurrent capture client). Instead the next recorder is prepared a few seconds
 * ahead, so a rotation is only `old.stop()` followed by `next.start()`; closing the old
 * file (move + callback) happens after the new one is already recording.
 */
export class SegmentRecorder {
  private readonly segmentMs: number;
  private readonly tickMs: number;
  private state: RecorderSnapshot['state'] = 'idle';
  private meetingId: string | null = null;
  private cur: Live | null = null;
  private next: Live | null = null;
  private nextPreparing: Promise<void> | null = null;
  private rotating = false;
  private rotation: Promise<void> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private closedMs = 0; // total duration of already-closed segments
  private pending: Promise<void>[] = [];
  private readonly finalized = new WeakSet<Live>();

  constructor(private readonly o: SegmentRecorderOptions) {
    this.segmentMs = o.segmentMs ?? SEGMENT_MS;
    this.tickMs = o.tickMs ?? 250;
  }

  getSnapshot(): RecorderSnapshot {
    const segMs = this.cur ? this.cur.recorder.getDurationMs() : 0;
    return {
      state: this.state,
      meetingId: this.meetingId,
      idx: this.cur?.idx ?? 0,
      elapsedMs: this.closedMs + segMs,
      levelDb: this.cur && this.state === 'recording' ? this.cur.recorder.getLevelDb() : undefined,
    };
  }

  async start(
    meetingId: string,
    opts: { startIdx?: number; startMs?: number } = {},
  ): Promise<CanStartResult> {
    if (this.state !== 'idle') return { ok: false, reason: 'busy' };
    const check = await this.o.canStart();
    if (!check.ok) return check;
    this.meetingId = meetingId;
    this.closedMs = opts.startMs ?? 0;
    await this.o.backend.setBackground(true);
    try {
      this.cur = await this.open(opts.startIdx ?? 0, this.closedMs);
      this.cur.recorder.start();
    } catch (e) {
      await this.o.backend.setBackground(false).catch(() => undefined);
      this.reset();
      throw e;
    }
    this.state = 'recording';
    this.timer = setInterval(() => void this.tick(), this.tickMs);
    this.emit();
    return { ok: true };
  }

  pause() {
    if (this.state !== 'recording' || !this.cur) return;
    this.cur.recorder.pause();
    this.state = 'paused';
    this.emit();
  }

  resume() {
    if (this.state !== 'paused' || !this.cur) return;
    this.cur.recorder.start();
    this.state = 'recording';
    this.emit();
  }

  /** Stops recording, closes the last segment and returns total recorded ms. */
  async stop(): Promise<number> {
    if (this.state === 'idle' || !this.cur) return 0;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.rotation?.catch(() => undefined); // never stop a segment mid-rotation
    await Promise.allSettled(this.pending);
    const last = this.cur;
    const next = this.next;
    this.cur = null;
    this.next = null;
    this.nextPreparing = null;
    const lastMs = last.recorder.getDurationMs();
    const result = await last.recorder.stop();
    this.closedMs += lastMs;
    await this.finalize(last, result.uri, lastMs);
    if (next)
      await next.recorder.stop().then(
        (r) => r.uri && this.o.fs.remove(r.uri),
        () => undefined,
      );
    const total = this.closedMs;
    await this.o.backend.setBackground(false).catch(() => undefined);
    this.reset();
    this.emit();
    return total;
  }

  /**
   * Moves in-progress files left by a crash/kill into the recordings folder.
   * Call at app start and before starting a recording. Returns the recovered segments
   * (the caller registers them; startMs is estimated as idx * segmentMs because pauses are unknown).
   */
  recoverOrphans(): (ClosedSegment & { meetingId: string })[] {
    const active = new Set<string>();
    if (this.cur) active.add(`${this.cur.baseName}${this.o.backend.extension}`);
    if (this.next) active.add(`${this.next.baseName}${this.o.backend.extension}`);
    const out: (ClosedSegment & { meetingId: string })[] = [];
    for (const orphan of detectOrphans(this.o.fs.list(this.o.inProgressDir), active)) {
      if (orphan.entry.size <= 0) {
        this.o.fs.remove(orphan.entry.path);
        continue;
      }
      const dir = meetingRecordingDir(this.o.recordingsRoot, orphan.meetingId);
      const dest = joinPath(dir, segmentFileName(orphan.idx, orphan.ext));
      let finalPath = dest;
      try {
        this.o.fs.ensureDir(dir);
        finalPath = moveUnique(this.o.fs, orphan.entry.path, dest);
      } catch (e) {
        this.o.onError?.(e);
        continue;
      }
      out.push({
        meetingId: orphan.meetingId,
        idx: orphan.idx,
        startMs: orphan.idx * this.segmentMs,
        durationMs: estimateDurationMs(orphan.entry.size, this.o.backend.bitRate),
        path: finalPath,
        bytes: orphan.entry.size,
      });
    }
    return out;
  }

  private async open(idx: number, startMs: number): Promise<Live> {
    const baseName = inProgressBaseName(this.meetingId as string, idx);
    const recorder = this.o.backend.create(baseName);
    await recorder.prepare();
    return { recorder, idx, baseName, startMs };
  }

  private async tick() {
    if (this.state === 'idle' || !this.cur) return;
    try {
      if (this.state === 'recording' && !this.rotating) {
        const elapsed = this.cur.recorder.getDurationMs();
        if (!this.next && !this.nextPreparing && shouldPrepareNext(elapsed, this.segmentMs)) {
          const idx = this.cur.idx + 1;
          const startMs = this.cur.startMs + this.segmentMs;
          this.nextPreparing = this.open(idx, startMs).then(
            (live) => {
              this.next = live;
              this.nextPreparing = null;
            },
            (e) => {
              this.nextPreparing = null;
              this.o.onError?.(e);
            },
          );
        }
        if (shouldRotate(elapsed, this.segmentMs)) {
          this.rotation = this.rotate();
          await this.rotation;
        }
      }
    } catch (e) {
      this.o.onError?.(e);
    }
    this.emit();
  }

  private async rotate() {
    if (!this.cur) return;
    this.rotating = true;
    try {
      await this.nextPreparing;
      const old = this.cur;
      const next = this.next ?? (await this.open(old.idx + 1, 0));
      const oldMs = old.recorder.getDurationMs();
      const stopped = await old.recorder.stop();
      // Real start of the next segment = end of the old one (actual, not nominal, duration).
      next.startMs = old.startMs + oldMs;
      next.recorder.start();
      this.cur = next;
      this.next = null;
      this.closedMs += oldMs;
      this.pending.push(this.finalize(old, stopped.uri, oldMs));
    } finally {
      this.rotating = false;
    }
  }

  /** Moves a stopped file to its final place and notifies; never throws. */
  private async finalize(seg: Live, uri: string | null, durationMs: number) {
    const meetingId = this.meetingId as string;
    if (!uri || this.finalized.has(seg)) return; // closing the same segment twice is a no-op
    this.finalized.add(seg);
    try {
      const bytes = this.o.fs.sizeOf(uri);
      if (!isUsableSegment(durationMs, bytes)) {
        this.o.fs.remove(uri);
        return;
      }
      const dir = meetingRecordingDir(this.o.recordingsRoot, meetingId);
      const dest = joinPath(dir, segmentFileName(seg.idx, this.o.backend.extension));
      let path = uri;
      try {
        this.o.fs.ensureDir(dir);
        path = moveUnique(this.o.fs, uri, dest);
      } catch (e) {
        this.o.onError?.(e); // keep the audio where it is; recoverOrphans will move it later
      }
      await this.o.onSegmentClosed({
        meetingId,
        idx: seg.idx,
        startMs: seg.startMs,
        durationMs,
        path,
        bytes,
      });
    } catch (e) {
      this.o.onError?.(e);
    }
  }

  private emit() {
    this.o.onTick?.(this.getSnapshot());
  }

  private reset() {
    this.state = 'idle';
    this.meetingId = null;
    this.cur = null;
    this.next = null;
    this.nextPreparing = null;
    this.rotation = null;
    this.pending = [];
    this.closedMs = 0;
  }
}
