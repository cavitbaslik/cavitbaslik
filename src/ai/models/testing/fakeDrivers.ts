// Test-only drivers for ModelManager: in-memory file system and a scriptable download driver.
import type { DownloadDriver, DownloadTask, ModelFs } from '../ModelManager';

export function createMemoryModelFs(dir = '/models') {
  const files = new Map<string, string>();
  const fs: ModelFs & { files: Map<string, string>; hashes: Map<string, string> } = {
    dir,
    files,
    hashes: new Map(),
    exists: async (p) => files.has(p),
    size: async (p) => (files.has(p) ? files.get(p)!.length : null),
    move: async (a, b) => {
      files.set(b, files.get(a) ?? '');
      files.delete(a);
    },
    remove: async (p) => void files.delete(p),
    readText: async (p) => files.get(p) ?? null,
    writeText: async (p, t) => void files.set(p, t),
    sha256: async (p) => fs.hashes.get(p) ?? `hash:${files.get(p)}`,
  };
  return fs;
}

export interface FakeDownloadDriver extends DownloadDriver {
  created: { url: string; dest: string; resumeData?: string }[];
  /** Next task completes with this status once `finishCurrent` is called. */
  finishCurrent(status?: number): void;
  failCurrent(err: Error): void;
  emitProgress(received: number, total: number): void;
}

/** Content written to dest on completion is `payload`; pause stores `resume:<bytes>` as resume data. */
export function createFakeDownloadDriver(
  fs: ReturnType<typeof createMemoryModelFs>,
  payload = 'DATA',
): FakeDownloadDriver {
  let current: {
    dest: string;
    resolve: (v: { status: number } | null) => void;
    reject: (e: Error) => void;
    progress: (r: number, t: number) => void;
  } | null = null;
  const driver: FakeDownloadDriver = {
    created: [],
    create(url, dest, onProgress, resumeData) {
      driver.created.push({ url, dest, resumeData });
      const task: DownloadTask = {
        start: () =>
          new Promise((resolve, reject) => {
            current = { dest, resolve, reject, progress: onProgress };
          }),
        async pause() {
          const c = current;
          current = null;
          fs.files.set(dest, 'partial');
          c?.resolve(null);
          return 'resume:7';
        },
      };
      return task;
    },
    finishCurrent(status = 200) {
      const c = current;
      current = null;
      if (!c) throw new Error('no active download');
      fs.files.set(c.dest, payload);
      c.resolve({ status });
    },
    failCurrent(err) {
      const c = current;
      current = null;
      c?.reject(err);
    },
    emitProgress(r, t) {
      current?.progress(r, t);
    },
  };
  return driver;
}
