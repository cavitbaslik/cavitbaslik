import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import { meetingsRepo } from '@/db';

import { expoFs, recordingsRoot } from './expoBackend';
import { importedFileName, joinPath, meetingRecordingDir } from './naming';
import { handleSegmentClosed } from './RecordingController';

export type ImportResult = 'imported' | 'canceled' | 'error';

/**
 * Lets the user pick an audio file, copies it under recordings/<meetingId>/ and registers it
 * as a single segment (idx 0) and sets the meeting to 'processing'.
 * TODO(whisper-stage): split into 5-minute chunks and read the real duration there
 * (durationMs is 0 here because decoding is not available without a native decoder).
 */
export async function pickAndImportAudio(meetingId: string): Promise<ImportResult> {
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'audio/*',
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets[0]) return 'canceled';
    const asset = res.assets[0];
    const dir = meetingRecordingDir(recordingsRoot(), meetingId);
    const dest = joinPath(dir, importedFileName(asset.name));
    expoFs.ensureDir(dir);
    new File(asset.uri).copy(new File(dest));
    expoFs.remove(asset.uri); // drop the cache copy
    await handleSegmentClosed({
      meetingId,
      idx: 0,
      startMs: 0,
      durationMs: 0,
      path: dest,
      bytes: expoFs.sizeOf(dest),
    });
    await meetingsRepo.update(meetingId, { status: 'processing' });
    return 'imported';
  } catch (e) {
    console.warn('[import-audio]', e);
    return 'error';
  }
}
