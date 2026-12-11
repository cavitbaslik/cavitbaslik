// Production wiring: segment queue (fake engines for now), audio store, storage budget.
import { create } from 'zustand';

import { segmentsRepo } from '@/db';
import { RoutingSummarizer } from '@/ai/summarize/routing';
import { SegmentQueue, canDeleteAudio } from '@/ai/pipeline/SegmentQueue';
import type { AudioStore } from '@/ai/pipeline/types';
import { StorageBudget, type StorageSources } from '@/ai/storage/StorageBudget';
import { createExpoStorageFs } from '@/ai/storage/expoStorageFs';

import { canTranscribeNow, getModelManager, getWhisperTranscriber, useModels } from './aiServices';
import { expoFs } from './expoBackend';

/**
 * DEV/test switch (not persisted). ON by default so audio files survive processing and a
 * real recording can be verified on the device. Setting label: "Dilim işlenince sesi sil".
 */
export const useKeepAudio = create<{ keepAudio: boolean; setKeepAudio: (v: boolean) => void }>(
  (set) => ({ keepAudio: true, setKeepAudio: (keepAudio) => set({ keepAudio }) }),
);

/** Real file deletion through expo-file-system. */
export const expoAudioStore: AudioStore = {
  async remove(path) {
    expoFs.remove(path);
  },
};

let queue: SegmentQueue | null = null;
export function getSegmentQueue(): SegmentQueue {
  queue ??= new SegmentQueue(getWhisperTranscriber(), new RoutingSummarizer(), expoAudioStore, {
    keepAudio: () => useKeepAudio.getState().keepAudio,
    canRun: canTranscribeNow, // model installed + not recording; otherwise segments stay queued
  });
  return queue;
}

export const storageSources: StorageSources = {
  async listAudio() {
    const rows = await segmentsRepo.listWithAudio();
    return rows.map((s) => ({
      segmentId: s.id,
      path: s.audio_path!,
      createdAt: s.created_at,
      processed: canDeleteAudio(s),
    }));
  },
  async listModels() {
    const active = useModels.getState().preferredId;
    return (await getModelManager())
      .installedPaths()
      .map((m) => ({ ...m, inUse: m.id === active }));
  },
};

let budget: StorageBudget | null = null;
export function getStorageBudget(): StorageBudget {
  budget ??= new StorageBudget(createExpoStorageFs(), storageSources);
  return budget;
}

/** Deletes a suggested audio file and clears the segment's audio_path (rows stay). */
export async function deleteSegmentAudio(segmentId: string, path: string): Promise<void> {
  await expoAudioStore.remove(path);
  await segmentsRepo.update(segmentId, { audio_path: null, status: 'done' });
}
