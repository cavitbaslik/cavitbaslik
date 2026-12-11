// Model download manager: resumable downloads (.part), sha256 verification, delete, cellular warning.
// Drivers (network, file system, connectivity) are injected; production drivers live in expoModelDrivers.ts.
import { MODEL_CATALOG, type ModelSpec } from './catalog';

export interface DownloadTask {
  /** Resolves when finished or paused. `null` means paused/cancelled (no completion). */
  start(): Promise<{ status: number } | null>;
  /** Pauses and returns serialized resume data (null if it cannot be resumed). */
  pause(): Promise<string | null>;
}

export interface DownloadDriver {
  create(
    url: string,
    destPath: string,
    onProgress: (received: number, total: number) => void,
    resumeData?: string,
  ): DownloadTask;
  /** Optional: resume data rebuilt from a partial file's size when the app was killed mid-download. */
  resumeFromPartial?(partBytes: number): string | null;
}

export interface ModelFs {
  dir: string;
  exists(path: string): Promise<boolean>;
  size(path: string): Promise<number | null>;
  move(from: string, to: string): Promise<void>;
  remove(path: string): Promise<void>;
  readText(path: string): Promise<string | null>;
  writeText(path: string, text: string): Promise<void>;
  sha256(path: string): Promise<string>;
}

export type NetworkKind = 'wifi' | 'cellular' | 'none' | 'unknown';
export interface NetworkInfo {
  getKind(): Promise<NetworkKind>;
}
/** Default: connectivity type is unknown (netinfo is intentionally not a dependency). */
export const unknownNetwork: NetworkInfo = { getKind: async () => 'unknown' };

export type ModelState =
  'not_installed' | 'downloading' | 'paused' | 'verifying' | 'installed' | 'failed';

export interface ModelStatus {
  id: string;
  state: ModelState;
  receivedBytes: number;
  totalBytes: number;
  verified: boolean;
  error?: string;
}

export type ModelEvent =
  | { type: 'progress'; id: string; receivedBytes: number; totalBytes: number }
  | { type: 'state'; id: string; state: ModelState; error?: string };

export type DownloadResult =
  | { result: 'installed' }
  | { result: 'paused' }
  | { result: 'cellular_warning' }
  | { result: 'failed'; error: string };

interface Entry {
  state: ModelState;
  received: number;
  total: number;
  verified: boolean;
  error?: string;
  task?: DownloadTask;
  resumeData?: string | null;
  /** Last total reported by the transport (content-length); 0 = unknown. */
  reportedTotal: number;
}

export class ModelManager {
  private readonly entries = new Map<string, Entry>();
  private readonly listeners = new Set<(e: ModelEvent) => void>();

  constructor(
    private readonly driver: DownloadDriver,
    private readonly fs: ModelFs,
    private readonly network: NetworkInfo = unknownNetwork,
    private readonly catalog: readonly ModelSpec[] = MODEL_CATALOG,
  ) {}

  onEvent(fn: (e: ModelEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(e: ModelEvent): void {
    for (const l of this.listeners) l(e);
  }

  private spec(id: string): ModelSpec {
    const s = this.catalog.find((m) => m.id === id);
    if (!s) throw new Error(`Unknown model: ${id}`);
    return s;
  }

  finalPath(id: string): string {
    return `${this.fs.dir}/${this.spec(id).fileName}`;
  }
  private partPath(id: string): string {
    return `${this.finalPath(id)}.part`;
  }
  private metaPath(id: string): string {
    return `${this.finalPath(id)}.part.json`;
  }

  private entry(id: string): Entry {
    let e = this.entries.get(id);
    if (!e) {
      e = {
        state: 'not_installed',
        received: 0,
        total: this.spec(id).sizeBytes,
        verified: false,
        reportedTotal: 0,
      };
      this.entries.set(id, e);
    }
    return e;
  }

  private setState(id: string, state: ModelState, error?: string): void {
    const e = this.entry(id);
    e.state = state;
    e.error = error;
    this.emit({ type: 'state', id, state, error });
  }

  /** True when the user should confirm before downloading (anything but Wi-Fi; unknown counts as warn). */
  async shouldWarnCellular(): Promise<boolean> {
    return (await this.network.getKind()) !== 'wifi';
  }

  /** Reconciles in-memory state with disk (call at startup). Surfaces interrupted downloads as paused. */
  async refresh(id: string): Promise<ModelStatus> {
    const e = this.entry(id);
    if (e.state === 'downloading' || e.state === 'verifying') return this.status(id);
    if (await this.fs.exists(this.finalPath(id))) {
      e.state = 'installed';
      e.received = e.total = (await this.fs.size(this.finalPath(id))) ?? e.total;
    } else if (await this.fs.exists(this.partPath(id))) {
      const partBytes = (await this.fs.size(this.partPath(id))) ?? 0;
      const meta =
        (await this.fs.readText(this.metaPath(id))) ??
        (partBytes > 0 ? (this.driver.resumeFromPartial?.(partBytes) ?? null) : null);
      e.resumeData = meta;
      e.received = partBytes;
      e.state = meta ? 'paused' : 'not_installed';
      if (!meta) await this.fs.remove(this.partPath(id)); // cannot resume without resume data
    } else {
      e.state = 'not_installed';
    }
    return this.status(id);
  }

  status(id: string): ModelStatus {
    const e = this.entry(id);
    return {
      id,
      state: e.state,
      receivedBytes: e.received,
      totalBytes: e.total,
      verified: e.verified,
      error: e.error,
    };
  }

  list(): ModelStatus[] {
    return this.catalog.map((m) => this.status(m.id));
  }

  isInstalled(id: string): boolean {
    return this.entry(id).state === 'installed';
  }

  installedPaths(): { id: string; path: string }[] {
    return this.catalog
      .filter((m) => this.isInstalled(m.id))
      .map((m) => ({ id: m.id, path: this.finalPath(m.id) }));
  }

  /** Starts or resumes a download. Pass confirmCellular=true after the user accepted the warning. */
  async download(id: string, opts: { confirmCellular?: boolean } = {}): Promise<DownloadResult> {
    const spec = this.spec(id);
    const e = this.entry(id);
    if (e.state === 'installed') return { result: 'installed' };
    if (e.state === 'downloading' || e.state === 'verifying') {
      return { result: 'failed', error: 'already_in_progress' };
    }
    if (!opts.confirmCellular && (await this.shouldWarnCellular())) {
      return { result: 'cellular_warning' };
    }

    const resumeData = e.state === 'paused' ? e.resumeData : null;
    if (!resumeData) {
      await this.fs.remove(this.partPath(id));
      await this.fs.remove(this.metaPath(id));
      e.received = 0;
    }
    const task = this.driver.create(
      spec.url,
      this.partPath(id),
      (received, total) => {
        e.received = received;
        e.total = total || spec.sizeBytes;
        e.reportedTotal = total;
        this.emit({ type: 'progress', id, receivedBytes: e.received, totalBytes: e.total });
      },
      resumeData ?? undefined,
    );
    e.task = task;
    this.setState(id, 'downloading');

    let res: { status: number } | null;
    try {
      res = await task.start();
    } catch (err) {
      return this.fail(id, err instanceof Error ? err.message : String(err), true);
    }
    e.task = undefined;
    if (!res) return { result: 'paused' }; // pause() already set state/persisted resume data
    if (res.status < 200 || res.status >= 300) return this.fail(id, `http_${res.status}`, false);

    this.setState(id, 'verifying');
    try {
      if (spec.sha256) {
        const actual = await this.fs.sha256(this.partPath(id));
        if (actual.toLowerCase() !== spec.sha256.toLowerCase()) {
          return this.fail(id, 'checksum_mismatch', false);
        }
        e.verified = true;
      } else {
        // No streaming hasher: size check against the server-reported length detects truncation.
        const actualSize = await this.fs.size(this.partPath(id));
        if (e.reportedTotal > 0 && actualSize !== null && actualSize !== e.reportedTotal) {
          return this.fail(id, 'size_mismatch', false);
        }
        e.verified = false; // TODO(verify): catalog has no checksum yet
      }
      await this.fs.move(this.partPath(id), this.finalPath(id));
      await this.fs.remove(this.metaPath(id));
    } catch (err) {
      return this.fail(id, err instanceof Error ? err.message : String(err), false);
    }
    e.resumeData = null;
    e.received = e.total = (await this.fs.size(this.finalPath(id))) ?? e.total;
    this.setState(id, 'installed');
    return { result: 'installed' };
  }

  private async fail(id: string, error: string, keepPart: boolean): Promise<DownloadResult> {
    if (!keepPart) {
      await this.fs.remove(this.partPath(id));
      await this.fs.remove(this.metaPath(id));
      this.entry(id).received = 0;
      this.entry(id).resumeData = null;
    }
    this.setState(id, 'failed', error);
    return { result: 'failed', error };
  }

  async pause(id: string): Promise<void> {
    const e = this.entry(id);
    if (e.state !== 'downloading' || !e.task) return;
    const data = await e.task.pause();
    e.resumeData = data;
    if (data) await this.fs.writeText(this.metaPath(id), data);
    // Without resume data the partial file is useless; next download restarts from zero.
    this.setState(id, data ? 'paused' : 'not_installed');
  }

  /** Resumes a paused download (same as download() but never asks for cellular confirmation again). */
  resume(id: string): Promise<DownloadResult> {
    return this.download(id, { confirmCellular: true });
  }

  /** Removes the model (or a partial download). Fails while a download is running. */
  async delete(id: string): Promise<void> {
    const e = this.entry(id);
    if (e.state === 'downloading' || e.state === 'verifying') {
      throw new Error('Model is being downloaded; pause it first');
    }
    await this.fs.remove(this.finalPath(id));
    await this.fs.remove(this.partPath(id));
    await this.fs.remove(this.metaPath(id));
    e.received = 0;
    e.resumeData = null;
    e.verified = false;
    this.setState(id, 'not_installed');
  }
}
