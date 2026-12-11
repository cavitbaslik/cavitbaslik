// Disk checks for recorded audio (expo-file-system). Kept separate so UI tests can mock it.
import { Directory, File } from 'expo-file-system';

import { inProgressDir, recordingsRoot } from './expoBackend';

export type AudioCheck = { ok: true; bytes: number } | { ok: false; reason: 'missing' | 'empty' };

/** Verifies that an audio file exists and is not empty before it is handed to the player. */
export function checkAudioFile(uri: string | null | undefined): AudioCheck {
  if (!uri) return { ok: false, reason: 'missing' };
  try {
    const f = new File(uri);
    if (!f.exists) return { ok: false, reason: 'missing' };
    const bytes = f.size ?? 0;
    return bytes > 0 ? { ok: true, bytes } : { ok: false, reason: 'empty' };
  } catch {
    return { ok: false, reason: 'missing' };
  }
}

export interface FolderStats {
  files: number;
  bytes: number;
  path: string;
}

function walk(dir: Directory, acc: { files: number; bytes: number }) {
  if (!dir.exists) return;
  for (const e of dir.list()) {
    if (e instanceof Directory) walk(e, acc);
    else {
      acc.files += 1;
      acc.bytes += (e as File).size ?? 0;
    }
  }
}

/** Real file count and size of a folder (recursive); proves the audio is on disk. */
export function folderStats(uri: string): FolderStats {
  const acc = { files: 0, bytes: 0 };
  try {
    walk(new Directory(uri), acc);
  } catch {
    // unreadable folder reads as empty
  }
  return { ...acc, path: uri };
}

export const recordingsStats = () => folderStats(recordingsRoot());
export const inProgressStats = () => folderStats(inProgressDir());
