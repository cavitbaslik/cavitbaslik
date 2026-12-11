// Thin wrapper over expo-audio's player so UI and tests can swap it (jest.mock('./playback')).
// Android decodes ADTS ".aac" through ExoPlayer/MediaPlayer, which supports it; unverified on
// Huawei HarmonyOS 2 -> the UI shows the reason when the file never loads.
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useRef } from 'react';

export interface PlaybackState {
  loaded: boolean;
  playing: boolean;
  finished: boolean;
  positionMs: number;
  durationMs: number;
}

export interface Playback extends PlaybackState {
  /** Loads a file and starts playing it. Throws if the platform rejects the source. */
  playUri(uri: string): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

export function usePlayback(): Playback {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const loadedUri = useRef<string | null>(null);

  const playUri = useCallback(
    (uri: string) => {
      loadedUri.current = uri;
      player.replace({ uri });
      player.play();
    },
    [player],
  );
  const pause = useCallback(() => player.pause(), [player]);
  const resume = useCallback(() => player.play(), [player]);
  const stop = useCallback(() => {
    player.pause();
    loadedUri.current = null;
  }, [player]);

  return {
    loaded: status.isLoaded,
    playing: status.playing,
    finished: status.didJustFinish,
    positionMs: Math.round((status.currentTime ?? 0) * 1000),
    durationMs: Math.round((status.duration ?? 0) * 1000),
    playUri,
    pause,
    resume,
    stop,
  };
}
