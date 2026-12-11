// On-device Whisper transcription (whisper.rn). Native pieces are injected so the class is unit-testable.
// Pipeline per segment: AAC -> 16 kHz mono WAV (temp) -> whisper -> TranscriptChunk[] -> temp WAV removed.
// Memory: one model context at a time, released after `idleReleaseMs`; one transcription at a time.
import type { Transcriber, TranscribeInput, TranscriptChunk } from '../pipeline/types';

export const MODEL_MISSING = 'MODEL_MISSING';

export interface WhisperSegment {
  text: string;
  /** whisper.cpp timestamps: 10 ms units. */
  t0: number;
  t1: number;
}
export interface WhisperJob {
  promise: Promise<{ segments: WhisperSegment[]; isAborted?: boolean }>;
}
export interface WhisperContextLike {
  transcribe(wavPath: string, opts: { language: string; maxThreads?: number }): WhisperJob;
  release(): Promise<void>;
}

export interface WhisperTranscriberDeps {
  /** Installed whisper model files (ModelManager.installedPaths()). */
  installedModels: () => { id: string; path: string }[] | Promise<{ id: string; path: string }[]>;
  /** User's preferred model id; falls back to any installed model. */
  preferredModelId: () => string | null;
  initContext: (modelPath: string) => Promise<WhisperContextLike>;
  /** Decodes the recorded file into a 16 kHz mono 16-bit PCM WAV at `wavPath`. */
  decodeToWav: (audioPath: string, wavPath: string) => Promise<void>;
  tempWavPath: (segmentId: string) => string;
  removeFile: (path: string) => Promise<void>;
  language?: string;
  maxThreads?: number;
  idleReleaseMs?: number;
}

export class WhisperTranscriber implements Transcriber {
  private ctx: { modelId: string; ctx: WhisperContextLike } | null = null;
  private tail: Promise<unknown> = Promise.resolve();
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: WhisperTranscriberDeps) {}

  /** Calls are serialized: only one transcription runs at a time. */
  transcribe(input: TranscribeInput): Promise<TranscriptChunk[]> {
    const run = this.tail.then(
      () => this.run(input),
      () => this.run(input),
    );
    this.tail = run.catch(() => undefined);
    return run;
  }

  /** Frees the native model (call when idle / low memory). */
  async release(): Promise<void> {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const c = this.ctx;
    this.ctx = null;
    if (c) await c.ctx.release();
  }

  private async pickModel(): Promise<{ id: string; path: string }> {
    const models = await this.deps.installedModels();
    const wanted = this.deps.preferredModelId();
    const m = models.find((x) => x.id === wanted) ?? models[0];
    if (!m) throw new Error(MODEL_MISSING);
    return m;
  }

  private async run(input: TranscribeInput): Promise<TranscriptChunk[]> {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const model = await this.pickModel();
    const wav = this.deps.tempWavPath(input.segmentId);
    try {
      await this.deps.decodeToWav(input.audioPath, wav);
      if (this.ctx && this.ctx.modelId !== model.id) await this.release();
      if (!this.ctx) this.ctx = { modelId: model.id, ctx: await this.deps.initContext(model.path) };
      const job = this.ctx.ctx.transcribe(wav, {
        language: this.deps.language ?? 'tr',
        maxThreads: this.deps.maxThreads ?? 4,
      });
      const res = await job.promise;
      if (res.isAborted) throw new Error('transcription_aborted');
      return res.segments
        .map((s) => ({
          startMs: Math.max(0, Math.round(s.t0 * 10)),
          endMs: Math.max(0, Math.round(s.t1 * 10)),
          text: s.text.trim(),
        }))
        .filter((c) => c.text.length > 0);
    } catch (err) {
      await this.release().catch(() => undefined); // a failed context is not reused
      throw err;
    } finally {
      await this.deps.removeFile(wav).catch(() => undefined);
      this.scheduleIdleRelease();
    }
  }

  private scheduleIdleRelease(): void {
    if (!this.ctx) return;
    this.idleTimer = setTimeout(
      () => void this.release().catch(() => undefined),
      this.deps.idleReleaseMs ?? 60_000,
    );
  }
}
