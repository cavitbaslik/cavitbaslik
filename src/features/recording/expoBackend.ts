// Platform wiring (expo-audio + expo-file-system). No Google Play Services: expo-audio uses
// MediaRecorder + a plain Android foreground service, safe for Huawei HarmonyOS 2.
import {
  AudioModule,
  AudioQuality,
  IOSOutputFormat,
  getRecordingPermissionsAsync,
  requestNotificationPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type RecordingOptions,
} from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { logError } from '@/lib/errorLog';

import { SegmentRecorder } from './SegmentRecorder';
import type {
  AudioRecorderLike,
  CanStartResult,
  RecorderBackend,
  RecordingFs,
  SegmentClosedHandler,
} from './types';

const BIT_RATE = 32000; // 16 kHz mono AAC ~ 0.25 MB/min
/** Spec §4.1: warn below 500 MB free. */
export const MIN_FREE_BYTES = 500 * 1024 * 1024;

// Android: ADTS AAC (".aac") is a frame stream, so a file cut by a crash stays playable.
// MPEG-4 (.m4a) only becomes valid when finalised, which would lose audio on a crash.
const EXTENSION = Platform.OS === 'android' ? '.aac' : '.m4a';

function options(fileName: string): RecordingOptions {
  return {
    directory: 'document',
    fileName,
    extension: EXTENSION,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: BIT_RATE,
    isMeteringEnabled: true,
    android: {
      extension: EXTENSION,
      outputFormat: 'aac_adts',
      audioEncoder: 'aac',
      sampleRate: 16000,
    },
    ios: {
      extension: EXTENSION,
      outputFormat: IOSOutputFormat.MPEG4AAC,
      audioQuality: AudioQuality.MEDIUM,
      sampleRate: 16000,
    },
    web: {},
  };
}

class ExpoRecorder implements AudioRecorderLike {
  private lastDuration = 0;
  private readonly rec: InstanceType<typeof AudioModule.AudioRecorder>;
  constructor(baseName: string) {
    const o = options(baseName);
    // Mirrors expo-audio's createRecordingOptions (platform-flattened).
    const flat = Platform.OS === 'android' ? { ...o, ...o.android } : { ...o, ...o.ios };
    // eslint-disable-next-line import/namespace
    this.rec = new AudioModule.AudioRecorder(flat);
  }
  prepare() {
    return this.rec.prepareToRecordAsync();
  }
  start() {
    this.rec.record();
  }
  pause() {
    this.rec.pause();
  }
  async stop() {
    this.lastDuration = this.getDurationMs();
    await this.rec.stop();
    return { uri: this.rec.uri };
  }
  getDurationMs() {
    const live = this.rec.getStatus().durationMillis;
    return live > 0 ? live : this.lastDuration;
  }
  getLevelDb() {
    return this.rec.getStatus().metering;
  }
}

export const expoBackend: RecorderBackend = {
  extension: EXTENSION,
  bitRate: BIT_RATE,
  create: (baseName) => new ExpoRecorder(baseName),
  async setBackground(on) {
    await setAudioModeAsync({
      allowsRecording: on,
      allowsBackgroundRecording: on,
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
      interruptionMode: 'doNotMix',
    });
  },
};

const asFile = (path: string) => new File(path);

export const expoFs: RecordingFs = {
  ensureDir(path) {
    const d = new Directory(path);
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
  },
  exists: (path) => asFile(path).exists,
  move(from, to) {
    asFile(from).move(new File(to));
  },
  sizeOf: (path) => asFile(path).size ?? 0,
  remove(path) {
    const f = asFile(path);
    if (f.exists) f.delete();
  },
  list(dir) {
    const d = new Directory(dir);
    if (!d.exists) return [];
    return d
      .list()
      .filter((e): e is File => e instanceof File)
      .map((f) => ({ name: f.name, path: f.uri, size: f.size ?? 0 }));
  },
};

export const recordingsRoot = () => new Directory(Paths.document, 'recordings').uri;
/** Where expo-audio writes in-progress files for directory: 'document'. */
export const inProgressDir = () => new Directory(Paths.document, 'Audio').uri;

/** Permission (mic; notifications on Android 13+ for the foreground service) and free-space check. */
export async function checkCanStart(): Promise<CanStartResult> {
  let perm = await getRecordingPermissionsAsync();
  if (!perm.granted) perm = await requestRecordingPermissionsAsync();
  if (!perm.granted) return { ok: false, reason: 'permission' };
  if (Platform.OS === 'android') {
    // Not fatal: without it the service notification is hidden but recording still works.
    await requestNotificationPermissionsAsync().catch(() => undefined);
  }
  if (Paths.availableDiskSpace < MIN_FREE_BYTES) return { ok: false, reason: 'storage' };
  return { ok: true };
}

export function createSegmentRecorder(
  onSegmentClosed: SegmentClosedHandler,
  onTick?: ConstructorParameters<typeof SegmentRecorder>[0]['onTick'],
) {
  return new SegmentRecorder({
    backend: expoBackend,
    fs: expoFs,
    recordingsRoot: recordingsRoot(),
    inProgressDir: inProgressDir(),
    onSegmentClosed,
    canStart: checkCanStart,
    onTick,
    onError: (e) => logError('recording', e),
  });
}
