import { Pressable, Text, View } from 'react-native';

import { useTheme } from './theme';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
};

/** 36 pt visual height, 44 pt touch target via hitSlop. */
export function Chip({ label, selected, onPress, tone = 'neutral' }: Props) {
  const th = useTheme();
  const c = th.colors;
  const toneColor =
    tone === 'success'
      ? c.success
      : tone === 'warning'
        ? c.warning
        : tone === 'danger'
          ? c.danger
          : tone === 'accent'
            ? c.accent
            : c.textMuted;
  const body = (
    <View
      style={{
        height: 36,
        paddingHorizontal: th.space.md,
        borderRadius: th.radius.pill,
        justifyContent: 'center',
        backgroundColor: selected ? c.accent : c.surfaceAlt,
        borderWidth: 1,
        borderColor: selected ? c.accent : c.border,
      }}
    >
      <Text
        numberOfLines={1}
        style={[th.typography.label, { color: selected ? c.textOnAccent : toneColor }]}
      >
        {label}
      </Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      hitSlop={4}
      onPress={onPress}
    >
      {body}
    </Pressable>
  );
}
