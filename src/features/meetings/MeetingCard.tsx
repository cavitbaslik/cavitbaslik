import { Text, View } from 'react-native';

import { t } from '@/i18n';
import type { MeetingRow } from '@/db';
import { formatWhen } from '@/lib/datetime';
import { Card } from '@/ui/Card';
import { Icon } from '@/ui/Icon';
import { StatusBadge } from '@/ui/StatusBadge';
import { useTheme } from '@/ui/theme';

import { meetingStatusTone, meetingTypeIcon } from './typeIcon';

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
            width: 40,
            height: 40,
            borderRadius: th.radius.md,
            backgroundColor: c.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={meetingTypeIcon(meeting.type)} size={22} color={c.accent} />
        </View>
        <View style={{ flex: 1, gap: th.space.xxs }}>
          <Text numberOfLines={1} style={[th.typography.heading, { color: c.text }]}>
            {meeting.title}
          </Text>
          <Text style={[th.typography.label, { color: c.accent }]}>{when}</Text>
          <StatusBadge
            label={t.meetings.statuses[meeting.status]}
            tone={meetingStatusTone(meeting.status)}
          />
          <Text numberOfLines={1} style={[th.typography.caption, { color: c.textMuted }]}>
            {meta}
          </Text>
        </View>
        <Icon name="chevron-forward" size={20} color={c.textMuted} />
      </View>
    </Card>
  );
}
