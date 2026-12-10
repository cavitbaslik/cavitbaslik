import { Pressable, Text, View } from 'react-native';

import { useTheme } from './theme';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
};

export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  const th = useTheme();
  const c = th.colors;
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: c.surfaceAlt,
        borderRadius: th.radius.pill,
        padding: th.space.xs,
      }}
    >
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: sel }}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: th.radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: sel ? c.accent : 'transparent',
            }}
          >
            <Text style={[th.typography.label, { color: sel ? c.textOnAccent : c.text }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
