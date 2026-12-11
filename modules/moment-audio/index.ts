// Native AAC/M4A -> 16 kHz mono 16-bit PCM WAV decoder (Android MediaExtractor + MediaCodec; no Google services).
import { requireOptionalNativeModule } from 'expo-modules-core';

export interface DecodeResult {
  durationMs: number;
}
interface MomentAudioNative {
  decodeToWavAsync(
    inputPath: string,
    outputPath: string,
    targetRate: number,
  ): Promise<DecodeResult>;
}

/** Returns null when the native module is unavailable (Expo Go, iOS, tests). */
export function getMomentAudio(): MomentAudioNative | null {
  return requireOptionalNativeModule<MomentAudioNative>('MomentAudio');
}
