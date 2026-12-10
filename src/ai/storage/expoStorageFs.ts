// Production StorageFs on top of expo-file-system (loaded lazily; not imported by tests).
import type { StorageFs } from './StorageBudget';

interface ExpoFsLike {
  documentDirectory: string | null;
  getInfoAsync(uri: string): Promise<{ exists: boolean; size?: number }>;
  getFreeDiskStorageAsync(): Promise<number>;
}

export function createExpoStorageFs(dbFileName = 'moment.db'): StorageFs {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const FS = require('expo-file-system/legacy') as ExpoFsLike;
  return {
    freeBytes: () => FS.getFreeDiskStorageAsync(),
    async fileSize(path) {
      const i = await FS.getInfoAsync(path);
      return i.exists ? (i.size ?? 0) : null;
    },
    async dbBytes() {
      const i = await FS.getInfoAsync(`${FS.documentDirectory ?? ''}SQLite/${dbFileName}`);
      return i.exists ? (i.size ?? 0) : 0;
    },
  };
}
