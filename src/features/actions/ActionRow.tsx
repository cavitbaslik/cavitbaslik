import { Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import type { ActionRow as Row } from '@/db';
import { formatDayOnly } from '@/lib/datetime';
import { useTheme } from '@/ui/theme';

import { daysOverdue, dueState } from './logic';

type Props = { action: Row; now: number; onToggle: () => void; onPress: () => void };

export function ActionRow({ action, now, onToggle, onPress }: Props) {
  const th = useTheme();
  const c = th.colors;
  const done = action.status === 'done';
  const state = dueState(action, now);
  const dueText =
    action.due === null
      ? t.date.noDate
      : state === 'overdue'
        ? t.date.daysOverdue(Math.max(1, daysOverdue(action.due, now)))
        : formatDayOnly(action.due, now);
  const dueColor = state === 'overdue' ? c.danger : state === 'soon' ? c.warning : c.textMuted;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: c.surface,
        borderRadius: th.radius.md,
        borderWidth: 1,
        borderColor: c.border,
        minHeight: 64,
      }}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={done ? t.actions.toggleOpen : t.actions.toggleDone}
        accessibilityState={{ checked: done }}
        onPress={onToggle}
        style={{
          width: th.touch.min,
          height: th.touch.min,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 6,
            borderWidth: 2,
            borderColor: done ? c.success : c.textMuted,
            backgroundColor: done ? c.success : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {done ? <Text style={{ color: c.textOnAccent, fontSize: 14 }}>✓</Text> : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={action.title}
        onPress={onPress}
        style={{
          flex: 1,
          minHeight: th.touch.min,
          justifyContent: 'center',
          paddingRight: th.space.md,
          paddingVertical: th.space.sm,
        }}
      >
        <Text
          numberOfLines={2}
          style={[
            th.typography.bodyStrong,
            {
              color: done ? c.textMuted : c.text,
              textDecorationLine: done ? 'line-through' : 'none',
            },
          ]}
        >
          {action.title}
        </Text>
        <Text style={[th.typography.caption, { color: done ? c.textMuted : dueColor }]}>
          {state === 'overdue' && !done ? '⚠ ' : ''}
          {dueText}
          {action.status === 'in_progress' ? ` · ${t.actions.statuses.in_progress}` : ''}
        </Text>
      </Pressable>
    </View>
  );
}
