import { Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import { dayKey, monthTitle } from '@/lib/datetime';
import { useTheme } from '@/ui/theme';

import { buildMonthGrid } from './calendar';

type Props = {
  year: number;
  month: number;
  marked: ReadonlySet<string>;
  selectedKey?: string | null;
  now: number;
  onPrev?: () => void;
  onNext?: () => void;
  onSelect?: (key: string) => void;
};

export function MiniCalendar({
  year,
  month,
  marked,
  selectedKey,
  now,
  onPrev,
  onNext,
  onSelect,
}: Props) {
  const th = useTheme();
  const c = th.colors;
  const todayKey = dayKey(now);
  const grid = buildMonthGrid(year, month);
  const arrow = (glyph: string, label: string, onPress?: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={{
        width: th.touch.min,
        height: th.touch.min,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: onPress ? 1 : 0,
      }}
    >
      <Text style={[th.typography.title, { color: c.accent }]}>{glyph}</Text>
    </Pressable>
  );
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: th.radius.lg,
        padding: th.space.sm,
        borderWidth: 1,
        borderColor: c.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {arrow('‹', t.date.prevMonth, onPrev)}
        <Text accessibilityRole="header" style={[th.typography.heading, { color: c.text }]}>
          {monthTitle(year, month)}
        </Text>
        {arrow('›', t.date.nextMonth, onNext)}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {t.date.weekdaysShort.map((d) => (
          <Text
            key={d}
            style={[th.typography.caption, { flex: 1, textAlign: 'center', color: c.textMuted }]}
          >
            {d}
          </Text>
        ))}
      </View>
      {grid.map((row) => (
        <View key={row[0].key} style={{ flexDirection: 'row' }}>
          {row.map((cell) => {
            const sel = cell.key === selectedKey;
            const isToday = cell.key === todayKey;
            return (
              <Pressable
                key={cell.key}
                accessibilityRole="button"
                accessibilityLabel={`${cell.day} ${t.date.months[month]}`}
                accessibilityState={{ selected: sel }}
                disabled={!onSelect || !cell.inMonth}
                onPress={() => onSelect?.(cell.key)}
                style={{
                  flex: 1,
                  height: th.touch.min,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: sel ? c.accent : 'transparent',
                    borderWidth: isToday && !sel ? 1 : 0,
                    borderColor: c.accent,
                  }}
                >
                  <Text
                    style={[
                      th.typography.body,
                      { color: sel ? c.textOnAccent : cell.inMonth ? c.text : c.border },
                    ]}
                  >
                    {cell.day}
                  </Text>
                  {cell.inMonth && marked.has(cell.key) ? (
                    <View
                      style={{
                        position: 'absolute',
                        bottom: 2,
                        width: 5,
                        height: 5,
                        borderRadius: 3,
                        backgroundColor: sel ? c.textOnAccent : c.accent,
                      }}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
