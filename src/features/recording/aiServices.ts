// Production wiring of on-device transcription: ModelManager (single instance), WhisperTranscriber, queue gate.
import { create } from 'zustand';

import { MODEL_CATALOG, DEFAULT_WHISPER_MODEL_ID } from '@/ai/models/catalog';
import { createExpoDownloadDriver, createExpoModelFs } from '@/ai/models/expoModelDrivers';
import { ModelManager, type ModelFs, type ModelStatus } from '@/ai/models/ModelManager';
import { WhisperTranscriber, type WhisperContextLike } from '@/ai/transcribe';
import { getMomentAudio } from '../../../modules/moment-audio';

const WHISPER_IDS = MODEL_CATALOG.filter((m) => m.kind === 'whisper').map((m) => m.id);
const TARGET_RATE = 16000;

interface ModelsState {
  ready: boolean;
  statuses: ModelStatus[];
  preferredId: string;
}
export const useModels = create<ModelsState>(() => ({
  ready: false,
  statuses: MODEL_CATALOG.map((m) => ({
    id: m.id,
    state: 'not_installed',
    receivedBytes: 0,
    totalBytes: m.sizeBytes,
    verified: false,
  })),
  preferredId: DEFAULT_WHISPER_MODEL_ID,
}));

/** True once any whisper model is installed. */
export const selectWhisperInstalled = (s: ModelsState): boolean =>
  s.statuses.some((x) => WHISPER_IDS.includes(x.id) && x.state === 'installed');

let modelFs: ModelFs | null = null;
let managerPromise: Promise<ModelManager> | null = null;

/** Single ModelManager instance; reconciles disk state and mirrors it into `useModels`. */
export function getModelManager(): Promise<ModelManager> {
  managerPromise ??= (async () => {
    modelFs = await createExpoModelFs();
    const mm = new ModelManager(createExpoDownloadDriver(), modelFs);
    const sync = () => useModels.setState({ statuses: mm.list() });
    mm.onEvent(sync);
    for (const m of MODEL_CATALOG) await mm.refresh(m.id);
    const saved = await modelFs.readText(`${modelFs.dir}/preferred.txt`);
    useModels.setState({
      ready: true,
      statuses: mm.list(),
      ...(saved && WHISPER_IDS.includes(saved.trim()) && { preferredId: saved.trim() }),
    });
    return mm;
  })();
  return managerPromise;
}

export async function setPreferredModel(id: string): Promise<void> {
  useModels.setState({ preferredId: id });
  await getModelManager();
  await modelFs?.writeText(`${modelFs.dir}/preferred.txt`, id);
}

/** Recording has priority: heavy transcription is not started while a recording is running. */
let recordingActive = false;
export const setRecordingActive = (v: boolean): void => {
  recordingActive = v;
};
export const isRecordingActive = (): boolean => recordingActive;

/** SegmentQueue gate: needs an installed model and no running recording; otherwise segments stay `queued`. */
export async function canTranscribeNow(): Promise<boolean> {
  if (recordingActive) return false;
  await getModelManager();
  return selectWhisperInstalled(useModels.getState());
}

const legacyFs = () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-file-system/legacy') as {
    cacheDirectory: string | null;
    deleteAsync(uri: string, o?: { idempotent?: boolean }): Promise<void>;
  };

let transcriber: WhisperTranscriber | null = null;
export function getWhisperTranscriber(): WhisperTranscriber {
  transcriber ??= new WhisperTranscriber({
    installedModels: async () => (await getModelManager()).installedPaths(),
    preferredModelId: () => useModels.getState().preferredId,
    initContext: async (path) => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { initWhisper } = require('whisper.rn/index') as {
        initWhisper(o: { filePath: string }): Promise<WhisperContextLike>;
      };
      return initWhisper({ filePath: path });
    },
    decodeToWav: async (audioPath, wavPath) => {
      const native = getMomentAudio();
      if (!native) throw new Error('AUDIO_DECODER_UNAVAILABLE');
      await native.decodeToWavAsync(audioPath, wavPath, TARGET_RATE);
    },
    tempWavPath: (id) => `${legacyFs().cacheDirectory ?? ''}whisper-${id}.wav`,
    removeFile: (p) => legacyFs().deleteAsync(p, { idempotent: true }),
  });
  return transcriber;
}
