// Segment state machine: queued -> transcribing -> summarizing -> summarized -> (audio deleted) -> done.
// Audio is deleted ONLY after transcript + report are committed to the DB (see canDeleteAudio).
import { getDb } from '@/db/client';
import { segmentsRepo, type SegmentRow } from '@/db/repos/segmentsRepo';
import { uuid } from '@/db/write';
import type { AudioStore, SegmentReport, Summarizer, Transcriber, TranscriptChunk } from './types';

export interface SegmentQueueOptions {
  maxAttempts?: number;
  /** Delay before retry n (1-based) = baseDelayMs * 2^(n-1). */
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  /** Battery/thermal gate: return false to defer heavy work (segments stay queued). */
  canRun?: () => Promise<boolean>;
  /** DEV/test switch: when it returns true the audio file is kept even after processing. */
  keepAudio?: () => boolean;
  now?: () => number;
}

export type QueueEvent =
  | { type: 'status'; segmentId: string; status: SegmentRow['status'] }
  | { type: 'retry'; segmentId: string; attempt: number; delayMs: number; error: string }
  | { type: 'deferred'; segmentId: string; error: string };

/** Errors flagged `deferred` (no API key, offline, quota) leave the segment waiting without using up attempts. */
const isDeferred = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && (e as { deferred?: unknown }).deferred === true;

/** Safe-to-delete rule: transcript and report are both committed. */
export function canDeleteAudio(s: SegmentRow): boolean {
  return (
    s.transcript_ready === 1 &&
    s.transcript_json !== null &&
    s.report_json !== null &&
    (s.status === 'summarized' || s.status === 'done')
  );
}

const PENDING: SegmentRow['status'][] = ['queued', 'transcribing', 'summarizing', 'summarized'];

export class SegmentQueue {
  private readonly maxAttempts: number;
  private readonly baseDelayMs: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly canRun: () => Promise<boolean>;
  private readonly keepAudio: () => boolean;
  private readonly now: () => number;
  private readonly listeners = new Set<(e: QueueEvent) => void>();
  private pending: string[] = [];
  private loop: Promise<void> | null = null;

  constructor(
    private readonly transcriber: Transcriber,
    private readonly summarizer: Summarizer,
    private readonly audio: AudioStore,
    opts: SegmentQueueOptions = {},
  ) {
    this.maxAttempts = opts.maxAttempts ?? 3;
    this.baseDelayMs = opts.baseDelayMs ?? 5000;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.canRun = opts.canRun ?? (async () => true);
    this.keepAudio = opts.keepAudio ?? (() => false);
    this.now = opts.now ?? Date.now;
  }

  onEvent(fn: (e: QueueEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(e: QueueEvent): void {
    for (const l of this.listeners) l(e);
  }

  private async setStatus(id: string, status: SegmentRow['status'], error: string | null = null) {
    await segmentsRepo.update(id, { status, error }, this.now());
    this.emit({ type: 'status', segmentId: id, status });
  }

  /** Marks a finished recording segment as queued and starts processing. Returns when the queue is idle. */
  async enqueue(
    segmentId: string,
    audioInfo?: { endMs?: number; bytes?: number; durationMs?: number },
  ) {
    await segmentsRepo.update(
      segmentId,
      {
        status: 'queued',
        error: null,
        ...(audioInfo?.endMs !== undefined && { end_ms: audioInfo.endMs }),
        ...(audioInfo?.bytes !== undefined && { bytes: audioInfo.bytes }),
        ...(audioInfo?.durationMs !== undefined && { duration_ms: audioInfo.durationMs }),
      },
      this.now(),
    );
    this.emit({ type: 'status', segmentId, status: 'queued' });
    return this.schedule([segmentId]);
  }

  /** App start: continue segments left half-done by a crash/kill. Failed ones are not retried automatically. */
  async resume(): Promise<void> {
    const rows = await segmentsRepo.listByStatus(PENDING);
    await this.schedule(rows.map((r) => r.id));
  }

  /** Manual retry of a failed segment (attempt counter reset). */
  async retryFailed(segmentId: string): Promise<void> {
    await segmentsRepo.update(
      segmentId,
      { status: 'queued', attempts: 0, error: null },
      this.now(),
    );
    this.emit({ type: 'status', segmentId, status: 'queued' });
    await this.schedule([segmentId]);
  }

  /** Deletes the audio file iff transcript + report are committed. Returns whether it was deleted. */
  async deleteAudioIfSafe(segmentId: string): Promise<boolean> {
    if (this.keepAudio()) return false;
    const s = await segmentsRepo.getById(segmentId);
    if (!s || !s.audio_path || !canDeleteAudio(s)) return false;
    await this.audio.remove(s.audio_path);
    await segmentsRepo.update(
      segmentId,
      { audio_path: null, status: 'done', error: null },
      this.now(),
    );
    this.emit({ type: 'status', segmentId, status: 'done' });
    return true;
  }

  private schedule(ids: string[]): Promise<void> {
    for (const id of ids) if (!this.pending.includes(id)) this.pending.push(id);
    this.loop ??= this.run().finally(() => {
      this.loop = null;
    });
    return this.loop;
  }

  private async run(): Promise<void> {
    while (this.pending.length) {
      if (!(await this.canRun())) {
        this.pending = []; // deferred; resume() picks them up again
        return;
      }
      const id = this.pending.shift()!;
      if ((await this.process(id)) === 'deferred') {
        this.pending = []; // same blocker for every segment; resume() retries later
        return;
      }
    }
  }

  private async process(id: string): Promise<'ok' | 'deferred'> {
    for (;;) {
      const s = await segmentsRepo.getById(id);
      if (!s || s.status === 'failed' || s.status === 'recording') return 'ok';
      if (s.status === 'done' && !s.audio_path) return 'ok';
      try {
        await this.step(s);
        return 'ok';
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (isDeferred(err)) {
          await segmentsRepo.update(id, { error: message }, this.now());
          this.emit({ type: 'deferred', segmentId: id, error: message });
          return 'deferred';
        }
        const attempts = s.attempts + 1;
        if (attempts >= this.maxAttempts) {
          await segmentsRepo.update(id, { status: 'failed', attempts, error: message }, this.now());
          this.emit({ type: 'status', segmentId: id, status: 'failed' });
          return 'ok';
        }
        const delayMs = this.baseDelayMs * 2 ** (attempts - 1);
        await segmentsRepo.update(id, { attempts, error: message }, this.now());
        this.emit({ type: 'retry', segmentId: id, attempt: attempts, delayMs, error: message });
        await this.sleep(delayMs);
      }
    }
  }

  /** Runs the whole remaining pipeline for one segment; throws on the first failing stage. */
  private async step(initial: SegmentRow): Promise<void> {
    let s = initial;

    if (!s.transcript_ready) {
      if (!s.audio_path) throw new Error('audio_missing');
      await this.setStatus(s.id, 'transcribing', s.error);
      const chunks = await this.transcriber.transcribe({
        segmentId: s.id,
        meetingId: s.meeting_id,
        idx: s.idx,
        audioPath: s.audio_path,
      });
      await this.commitTranscript(s, chunks);
      s = (await segmentsRepo.getById(s.id))!;
    }

    if (s.report_json === null) {
      const transcript = JSON.parse(s.transcript_json ?? '[]') as TranscriptChunk[];
      if (s.status !== 'summarizing') await this.setStatus(s.id, 'summarizing');
      const report = await this.summarizer.summarize({
        segmentId: s.id,
        meetingId: s.meeting_id,
        idx: s.idx,
        transcript,
      });
      if (report === null || typeof report !== 'object' || Array.isArray(report)) {
        throw new Error('invalid_report');
      }
      await segmentsRepo.update(
        s.id,
        {
          report_json: JSON.stringify(report satisfies SegmentReport),
          status: 'summarized',
          error: null,
        },
        this.now(),
      );
      this.emit({ type: 'status', segmentId: s.id, status: 'summarized' });
    }

    try {
      await this.deleteAudioIfSafe(s.id);
    } catch (err) {
      // Pipeline output is safe in the DB; only cleanup failed. Keep audio, retry on next resume().
      await segmentsRepo.update(
        s.id,
        { error: `audio_cleanup_failed: ${err instanceof Error ? err.message : String(err)}` },
        this.now(),
      );
    }
  }

  /** Atomically stores transcript (FTS + segment row) and moves the segment to 'summarizing'. */
  private async commitTranscript(s: SegmentRow, chunks: TranscriptChunk[]): Promise<void> {
    const db = await getDb();
    const now = this.now();
    await db.transaction(async (tx) => {
      for (const c of chunks) {
        await tx.run(
          `INSERT INTO transcript_segments (id, org_id, created_at, updated_at, deleted_at, meeting_id, start_ms, end_ms, speaker, text)
           VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
          [
            uuid(),
            s.org_id,
            now,
            now,
            s.meeting_id,
            s.start_ms + c.startMs,
            s.start_ms + c.endMs,
            c.speaker ?? null,
            c.text,
          ],
        );
      }
      await segmentsRepo.updateIn(
        tx,
        s.id,
        {
          transcript_ready: 1,
          transcript_json: JSON.stringify(chunks),
          status: 'summarizing',
          error: null,
        },
        now,
      );
    });
    this.emit({ type: 'status', segmentId: s.id, status: 'summarizing' });
  }
}
