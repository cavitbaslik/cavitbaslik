import { Text, View } from 'react-native';

import { t } from '@/i18n';
import type { MeetingRow, MeetingStatus } from '@/db';
import { formatWhen } from '@/lib/datetime';
import { Card } from '@/ui/Card';
import { useTheme } from '@/ui/theme';

import type { Palette } from '@/ui/tokens';

const statusColor = (s: MeetingStatus, c: Palette) =>
  s === 'recording'
    ? c.recording
    : s === 'done' || s === 'ready'
      ? c.success
      : s === 'processing'
        ? c.warning
        : c.info;

type Props = {
  meeting: MeetingRow;
  now: number;
  teamName?: string | null;
  highlight?: boolean;
  onPress: () => void;
};

export function MeetingCard({ meeting, now, teamName, highlight, onPress }: Props) {
  const th = useTheme();
  const c = th.colors;
  const when = formatWhen(meeting.scheduled_at ?? meeting.created_at, now);
  const typeLabel = (t.meetingTypes as Record<string, string>)[meeting.type] ?? meeting.type;
  const place = t.meetings.place[meeting.location_mode];
  const meta = [typeLabel, teamName, place].filter(Boolean).join(' · ');
  return (
    <Card
      onPress={onPress}
      tone={highlight ? 'accent' : 'default'}
      accessibilityLabel={`${meeting.title}, ${when}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.space.md, minHeight: 48 }}>
        <View
          style={{
            width: 6,
            alignSelf: 'stretch',
            borderRadius: 3,
            backgroundColor: statusColor(meeting.status, c),
          }}
        />
        <View style={{ flex: 1, gap: th.space.xxs }}>
          <Text numberOfLines={1} style={[th.typography.heading, { color: c.text }]}>
            {meeting.title}
          </Text>
          <Text style={[th.typography.label, { color: c.accent }]}>
            {when} · {t.meetings.statuses[meeting.status]}
          </Text>
          <Text numberOfLines={1} style={[th.typography.caption, { color: c.textMuted }]}>
            {meta}
          </Text>
        </View>
        <Text style={[th.typography.title, { color: c.textMuted }]}>›</Text>
      </View>
    </Card>
  );
}
