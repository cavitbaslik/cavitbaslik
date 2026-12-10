import { View } from 'react-native';

import { useTheme } from '@/ui';

/** Bars of the recent input level (0..1 each), newest on the right. */
export function LevelMeter({ levels, active }: { levels: readonly number[]; active: boolean }) {
  const th = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        justifyContent: 'center',
      }}
    >
      {levels.map((l, i) => (
        <View
          key={i}
          style={{
            width: 5,
            height: 4 + Math.round(l * 44),
            borderRadius: 3,
            backgroundColor: active ? th.colors.recording : th.colors.border,
          }}
        />
      ))}
    </View>
  );
}
