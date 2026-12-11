// Production drivers for ModelManager (expo-file-system, loaded lazily; not used by unit tests).
// TODO(verify): module path 'expo-file-system/legacy' depends on the installed expo-file-system version.
import { Platform } from 'react-native';

import type { DownloadDriver, ModelFs, NetworkInfo } from './ModelManager';

interface ResumableLike {
  downloadAsync(): Promise<{ status: number } | undefined>;
  pauseAsync(): Promise<{ resumeData?: string }>;
}
interface FsLike {
  documentDirectory: string | null;
  getInfoAsync(uri: string): Promise<{ exists: boolean; size?: number }>;
  moveAsync(o: { from: string; to: string }): Promise<void>;
  deleteAsync(uri: string, o?: { idempotent?: boolean }): Promise<void>;
  readAsStringAsync(uri: string): Promise<string>;
  writeAsStringAsync(uri: string, s: string): Promise<void>;
  makeDirectoryAsync(uri: string, o?: { intermediates?: boolean }): Promise<void>;
  createDownloadResumable(
    url: string,
    dest: string,
    opts: object,
    cb: (p: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => void,
    resumeData?: string,
  ): ResumableLike;
}

const load = (): FsLike =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-file-system/legacy') as FsLike;

export function createExpoDownloadDriver(): DownloadDriver {
  const FS = load();
  return {
    // Android resume data is the byte offset (HTTP Range); iOS data is an opaque blob, so no fallback there.
    resumeFromPartial: (bytes) => (Platform.OS === 'android' ? String(bytes) : null),
    create(url, dest, onProgress, resumeData) {
      const r = FS.createDownloadResumable(
        url,
        dest,
        {},
        (p) => onProgress(p.totalBytesWritten, p.totalBytesExpectedToWrite),
        resumeData,
      );
      return {
        async start() {
          return (await r.downloadAsync()) ?? null;
        },
        async pause() {
          return (await r.pauseAsync()).resumeData ?? null;
        },
      };
    },
  };
}

export async function createExpoModelFs(): Promise<ModelFs> {
  const FS = load();
  const dir = `${FS.documentDirectory ?? ''}models`;
  await FS.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
  return {
    dir,
    exists: async (p) => (await FS.getInfoAsync(p)).exists,
    size: async (p) => {
      const i = await FS.getInfoAsync(p);
      return i.exists ? (i.size ?? 0) : null;
    },
    move: (from, to) => FS.moveAsync({ from, to }),
    remove: (p) => FS.deleteAsync(p, { idempotent: true }),
    readText: async (p) => ((await FS.getInfoAsync(p)).exists ? FS.readAsStringAsync(p) : null),
    writeText: (p, t) => FS.writeAsStringAsync(p, t),
    // TODO: needs a streaming native hasher (large files); do not read whole file into JS memory.
    sha256: async () => {
      throw new Error('sha256 hasher not available yet');
    },
  };
}

export const defaultNetworkInfo: NetworkInfo = { getKind: async () => 'unknown' };
