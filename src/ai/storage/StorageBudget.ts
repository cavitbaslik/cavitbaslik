// Tracks app data usage (DB + audio segments + model files) against a fixed budget.
// File-system access is abstracted (StorageFs); production adapter lives in expoStorageFs.ts.

export const STORAGE_LIMIT_BYTES = 2 * 1024 ** 3; // 2 GB
export const MIN_FREE_BYTES = 500 * 1024 ** 2; // 500 MB

export interface StorageFs {
  freeBytes(): Promise<number>;
  /** Size in bytes, or null if the file does not exist. */
  fileSize(path: string): Promise<number | null>;
  dbBytes(): Promise<number>;
}

export interface AudioItem {
  segmentId: string;
  path: string;
  createdAt: number;
  /** true only when transcript + report are committed (audio is safe to delete). */
  processed: boolean;
}

export interface ModelItem {
  id: string;
  path: string;
  /** true when the model is the user's active selection (never suggested for removal). */
  inUse: boolean;
}

export interface StorageSources {
  listAudio(): Promise<AudioItem[]>;
  listModels(): Promise<ModelItem[]>;
}

export interface StorageUsage {
  dbBytes: number;
  audioBytes: number;
  modelBytes: number;
  totalBytes: number;
  limitBytes: number;
  freeBytes: number;
}

export type RecordingBlock = 'low_free_space' | 'budget_exceeded';
export interface RecordingCheck {
  ok: boolean;
  reason?: RecordingBlock;
  /** Turkish, user-facing. */
  message?: string;
}

export interface CleanupSuggestion {
  kind: 'audio' | 'model';
  id: string;
  path: string;
  bytes: number;
}

export interface StorageBudgetOptions {
  limitBytes?: number;
  minFreeBytes?: number;
}

export class StorageBudget {
  private readonly limitBytes: number;
  private readonly minFreeBytes: number;

  constructor(
    private readonly fs: StorageFs,
    private readonly sources: StorageSources,
    opts: StorageBudgetOptions = {},
  ) {
    this.limitBytes = opts.limitBytes ?? STORAGE_LIMIT_BYTES;
    this.minFreeBytes = opts.minFreeBytes ?? MIN_FREE_BYTES;
  }

  private async sizeOf(paths: string[]): Promise<number> {
    let sum = 0;
    for (const p of paths) sum += (await this.fs.fileSize(p)) ?? 0;
    return sum;
  }

  async usage(): Promise<StorageUsage> {
    const [audio, models, dbBytes, freeBytes] = await Promise.all([
      this.sources.listAudio(),
      this.sources.listModels(),
      this.fs.dbBytes(),
      this.fs.freeBytes(),
    ]);
    const audioBytes = await this.sizeOf(audio.map((a) => a.path));
    const modelBytes = await this.sizeOf(models.map((m) => m.path));
    return {
      dbBytes,
      audioBytes,
      modelBytes,
      totalBytes: dbBytes + audioBytes + modelBytes,
      limitBytes: this.limitBytes,
      freeBytes,
    };
  }

  async canStartRecording(): Promise<RecordingCheck> {
    const u = await this.usage();
    if (u.freeBytes < this.minFreeBytes) {
      return {
        ok: false,
        reason: 'low_free_space',
        message: 'Cihazda boş alan 500 MB altında. Kayıt öncesi yer açın.',
      };
    }
    if (u.totalBytes >= u.limitBytes) {
      return {
        ok: false,
        reason: 'budget_exceeded',
        message:
          'Uygulama verisi 2 GB sınırına ulaştı. İşlenmiş ses veya kullanılmayan modelleri silin.',
      };
    }
    return { ok: true };
  }

  /**
   * Ordered deletion candidates: processed audio (oldest first), then unused models (largest first).
   * Unprocessed audio and in-use models are never suggested. If `needBytes` is given, the list stops
   * once enough would be reclaimed; default is the amount needed to get back under the limit
   * (or everything eligible when already comfortably under it).
   */
  async suggestCleanup(needBytes?: number): Promise<CleanupSuggestion[]> {
    const [audio, models, u] = await Promise.all([
      this.sources.listAudio(),
      this.sources.listModels(),
      this.usage(),
    ]);
    const need = needBytes ?? Math.max(0, u.totalBytes - u.limitBytes);
    const out: CleanupSuggestion[] = [];
    let reclaimed = 0;
    const push = (c: CleanupSuggestion) => {
      out.push(c);
      reclaimed += c.bytes;
    };
    const done = () => (needBytes !== undefined || need > 0 ? reclaimed >= need : false);

    const processed = audio.filter((a) => a.processed).sort((a, b) => a.createdAt - b.createdAt);
    for (const a of processed) {
      if (done()) return out;
      const bytes = (await this.fs.fileSize(a.path)) ?? 0;
      push({ kind: 'audio', id: a.segmentId, path: a.path, bytes });
    }
    const unused: CleanupSuggestion[] = [];
    for (const m of models.filter((x) => !x.inUse)) {
      unused.push({
        kind: 'model',
        id: m.id,
        path: m.path,
        bytes: (await this.fs.fileSize(m.path)) ?? 0,
      });
    }
    unused.sort((a, b) => b.bytes - a.bytes);
    for (const m of unused) {
      if (done()) return out;
      push(m);
    }
    return out;
  }
}
