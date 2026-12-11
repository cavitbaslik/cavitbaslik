import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import { formatDuration } from '@/lib/format';
import { Button, useTheme } from '@/ui';

import { checkAudioFile } from './audioFile';
import { usePlayback } from './playback';

export interface PlayableSegment {
  id: string;
  audioPath: string | null;
  durationMs: number;
}

/** If the player never reports "loaded" within this time the format is treated as unplayable. */
export const LOAD_TIMEOUT_MS = 4000;

export function useSegmentPlayback(segments: PlayableSegment[]) {
  const pb = usePlayback();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [queueMode, setQueueMode] = useState(false);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const segRef = useRef(segments);
  useEffect(() => {
    segRef.current = segments;
  });

  const play = useCallback(
    (seg: PlayableSegment): boolean => {
      const check = checkAudioFile(seg.audioPath);
      if (!check.ok) {
        setError({
          id: seg.id,
          message: check.reason === 'empty' ? t.playback.empty : t.playback.missing,
        });
        return false;
      }
      try {
        pb.playUri(seg.audioPath as string);
        setError(null);
        setActiveId(seg.id);
        return true;
      } catch (e) {
        setError({
          id: seg.id,
          message: `${t.playback.cannotPlay} (${e instanceof Error ? e.message : String(e)})`,
        });
        return false;
      }
    },
    [pb],
  );

  // Source never loaded -> show why instead of a silent button.
  useEffect(() => {
    if (!activeId || pb.loaded) return;
    const timer = setTimeout(() => {
      setError({ id: activeId, message: t.playback.cannotPlay });
      setActiveId(null);
      setQueueMode(false);
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [activeId, pb.loaded]);

  // Sequential queue: advance when the current segment finishes.
  useEffect(() => {
    if (!pb.finished || !activeId) return;
    const list = segRef.current.filter((s) => s.audioPath);
    const i = list.findIndex((s) => s.id === activeId);
    const next = queueMode ? list[i + 1] : undefined;
    if (next) {
      if (!play(next)) setQueueMode(false);
    } else {
      setActiveId(null);
      setQueueMode(false);
    }
  }, [pb.finished]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    activeId,
    queueMode,
    error,
    playing: pb.playing,
    positionMs: pb.positionMs,
    durationMs: pb.durationMs,
    toggle(seg: PlayableSegment) {
      setQueueMode(false);
      if (activeId === seg.id) {
        if (pb.playing) pb.pause();
        else pb.resume();
      } else play(seg);
    },
    playAll() {
      const first = segRef.current.find((s) => s.audioPath);
      if (!first) {
        setError({ id: '', message: t.playback.missing });
        return;
      }
      setQueueMode(true);
      if (!play(first)) setQueueMode(false);
    },
    stop() {
      pb.stop();
      setActiveId(null);
      setQueueMode(false);
    },
  };
}

export type SegmentPlaybackCtl = ReturnType<typeof useSegmentPlayback>;
const Ctx = createContext<SegmentPlaybackCtl | null>(null);
export const SegmentPlaybackProvider = Ctx.Provider;
export const useSegmentPlaybackCtl = () => useContext(Ctx);

/** "Tüm kaydı sırayla dinle" / stop button. */
export function PlayAllButton({ ctl }: { ctl: SegmentPlaybackCtl }) {
  return (
    <Button
      variant="secondary"
      label={ctl.queueMode ? `■ ${t.playback.stopAll}` : `▶ ${t.playback.playAll}`}
      onPress={() => (ctl.queueMode ? ctl.stop() : ctl.playAll())}
    />
  );
}

/** Play/pause, progress bar and time for one segment. */
export function SegmentPlayRow({ seg, ctl }: { seg: PlayableSegment; ctl: SegmentPlaybackCtl }) {
  const th = useTheme();
  const active = ctl.activeId === seg.id;
  const total = active && ctl.durationMs > 0 ? ctl.durationMs : seg.durationMs;
  const pos = active ? Math.min(ctl.positionMs, total) : 0;
  const frac = total > 0 ? pos / total : 0;
  const err = ctl.error && ctl.error.id === seg.id ? ctl.error.message : null;
  const label = active && ctl.playing ? t.playback.pause : t.playback.play;

  if (!seg.audioPath) {
    return (
      <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
        {t.playback.audioDeleted}
      </Text>
    );
  }
  return (
    <View style={{ gap: th.space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.space.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => ctl.toggle(seg)}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: th.colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: th.colors.textOnAccent, fontSize: 18 }}>
            {active && ctl.playing ? '⏸' : '▶'}
          </Text>
        </Pressable>
        <View style={{ flex: 1, gap: th.space.xs }}>
          <View
            accessibilityRole="progressbar"
            style={{
              height: 6,
              borderRadius: 3,
              overflow: 'hidden',
              backgroundColor: th.colors.border,
            }}
          >
            <View
              style={{
                height: 6,
                width: `${Math.round(frac * 100)}%`,
                backgroundColor: th.colors.accent,
              }}
            />
          </View>
          <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
            {formatDuration(pos)} / {formatDuration(total)}
          </Text>
        </View>
      </View>
      {err ? (
        <Text
          accessibilityRole="alert"
          style={[th.typography.caption, { color: th.colors.danger }]}
        >
          {err}
        </Text>
      ) : null}
    </View>
  );
}
