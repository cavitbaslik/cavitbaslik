import { ScrollView, Text, View } from 'react-native';

import { t } from '@/i18n';
import { formatDuration } from '@/lib/format';
import { useTheme } from '@/ui';

import type { TimelineItem, TimelineStatus } from './timeline';

const GLYPH: Record<TimelineStatus, string> = {
  recording: '●',
  queued: '⏳',
  transcribing: '⟳',
  reporting: '⟳',
  done: '✓',
  error: '⚠',
};

/** Horizontal strip of segments (short list: plain ScrollView, not worth a virtual list). */
export function SegmentTimeline({ items }: { items: readonly TimelineItem[] }) {
  const th = useTheme();
  const c = th.colors;
  const color = (s: TimelineStatus) =>
    s === 'recording'
      ? c.recording
      : s === 'done'
        ? c.success
        : s === 'error'
          ? c.danger
          : c.textMuted;
  return (
    <View style={{ gap: th.space.sm }}>
      <Text style={[th.typography.label, { color: c.textMuted }]}>{t.record.segments}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: th.space.sm }}
      >
        {items.map((it) => (
          <View
            key={it.idx}
            accessible
            accessibilityLabel={`${t.record.segmentLabel} ${it.idx + 1}, ${t.record.segmentStatus[it.status]}, ${formatDuration(it.startMs)}`}
            style={{
              minHeight: th.touch.min,
              paddingHorizontal: th.space.md,
              borderRadius: th.radius.md,
              borderWidth: 1,
              borderColor: it.status === 'recording' ? c.recording : c.border,
              backgroundColor: c.surface,
              justifyContent: 'center',
            }}
          >
            <Text style={[th.typography.bodyStrong, { color: color(it.status) }]}>
              {it.idx + 1} {GLYPH[it.status]}
            </Text>
            <Text style={[th.typography.caption, { color: c.textMuted }]}>
              {formatDuration(it.startMs)}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
