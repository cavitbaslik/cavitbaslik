export interface ClosedSegment {
  idx: number;
  startMs: number;
  durationMs: number;
  path: string;
  bytes: number;
}

export type SegmentClosedHandler = (
  segment: ClosedSegment & { meetingId: string },
) => void | Promise<void>;

export type RecorderState = 'idle' | 'recording' | 'paused';

export interface RecorderSnapshot {
  state: RecorderState;
  meetingId: string | null;
  /** Index of the segment currently being written. */
  idx: number;
  /** Total recorded time (pauses excluded). */
  elapsedMs: number;
  /** Metering in dBFS (-160..0), undefined when unavailable. */
  levelDb?: number;
}

export type CanStartResult =
  | { ok: true }
  | { ok: false; reason: 'permission' | 'storage' | 'busy' | 'error'; message?: string };

/** Minimal surface of a platform recorder (expo-audio AudioRecorder adapts to this). */
export interface AudioRecorderLike {
  prepare(): Promise<void>;
  start(): void;
  pause(): void;
  stop(): Promise<{ uri: string | null }>;
  getDurationMs(): number;
  getLevelDb(): number | undefined;
}

export interface RecorderBackend {
  /** File extension including dot, e.g. ".aac". */
  readonly extension: string;
  /** Bits per second used for duration estimation of recovered files. */
  readonly bitRate: number;
  /** Creates a recorder writing to the in-progress directory under the given base name (no extension). */
  create(baseName: string): AudioRecorderLike;
  /** Enables/disables background recording (foreground service on Android). */
  setBackground(on: boolean): Promise<void>;
}

export interface FsEntry {
  name: string;
  path: string;
  size: number;
}

export interface RecordingFs {
  ensureDir(path: string): void;
  exists(path: string): boolean;
  move(from: string, to: string): void;
  sizeOf(path: string): number;
  remove(path: string): void;
  /** Lists files (not directories) in a directory; [] if it does not exist. */
  list(dir: string): FsEntry[];
}
