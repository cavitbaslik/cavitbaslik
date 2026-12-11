import { Pressable, Text, View } from 'react-native';

import type { MeetingRow } from '@/db';
import { t } from '@/i18n';
import { formatWhen } from '@/lib/datetime';
import { Icon } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';
import { brand } from '@/ui/tokens';

type Props = { meeting: MeetingRow | null; now: number; onOpen: () => void; onCta: () => void };

/** Magenta hero card: next meeting (CTA "Kayda başla") or empty state (CTA "Toplantı planla"). */
export function NextMeetingHero({ meeting, now, onOpen, onCta }: Props) {
  const th = useTheme();
  const when = meeting ? formatWhen(meeting.scheduled_at ?? meeting.created_at, now) : '';
  const type = meeting
    ? ((t.meetingTypes as Record<string, string>)[meeting.type] ?? meeting.type)
    : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        meeting ? `${t.dashboard.next}: ${meeting.title}, ${when}` : t.dashboard.nextEmpty
      }
      disabled={!meeting}
      onPress={onOpen}
      style={{
        backgroundColor: brand.magentaDark,
        borderRadius: th.radius.xl,
        padding: th.space.xl,
        overflow: 'hidden',
        ...th.shadow.raised,
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: -50,
          right: -40,
          width: 170,
          height: 170,
          borderRadius: 85,
          backgroundColor: 'rgba(255,255,255,0.12)',
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: -60,
          right: 50,
          width: 120,
          height: 120,
          borderRadius: 60,
          backgroundColor: 'rgba(255,255,255,0.08)',
        }}
      />
      <View style={{ gap: th.space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.space.sm }}>
          <Icon name="calendar" size={16} color="#FFFFFF" />
          <Text style={[th.typography.label, { color: '#FFFFFF' }]}>{t.dashboard.next}</Text>
        </View>
        <View style={{ gap: th.space.xxs }}>
          <Text numberOfLines={2} style={[th.typography.title, { color: '#FFFFFF' }]}>
            {meeting ? meeting.title : t.dashboard.nextEmpty}
          </Text>
          {meeting ? (
            <Text style={[th.typography.body, { color: '#FFFFFF' }]}>
              {when} · {type}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={meeting ? t.dashboard.startRecording : t.dashboard.plan}
          onPress={onCta}
          style={{
            alignSelf: 'flex-start',
            flexDirection: 'row',
            alignItems: 'center',
            gap: th.space.sm,
            minHeight: th.touch.min,
            paddingHorizontal: th.space.lg,
            borderRadius: th.radius.pill,
            backgroundColor: '#FFFFFF',
          }}
        >
          <Icon name={meeting ? 'mic' : 'add'} size={20} color={brand.magentaDark} />
          <Text style={[th.typography.bodyStrong, { color: brand.magentaDark }]}>
            {meeting ? t.dashboard.startRecording : t.dashboard.plan}
          </Text>
        </Pressable>
      </View>
    </Pressable>
  );
}
