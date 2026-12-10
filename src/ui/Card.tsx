import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from './theme';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  tone?: 'default' | 'accent' | 'warning';
  accessibilityLabel?: string;
};

export function Card({ children, onPress, tone = 'default', accessibilityLabel }: Props) {
  const th = useTheme();
  const c = th.colors;
  const bg = tone === 'accent' ? c.accentSoft : c.surface;
  const border = tone === 'warning' ? c.warning : c.border;
  const style = {
    backgroundColor: bg,
    borderRadius: th.radius.lg,
    padding: th.space.lg,
    borderWidth: th.name === 'dark' || tone === 'warning' ? 1 : 0,
    borderColor: border,
    ...(th.name === 'dark' ? th.shadow.none : th.shadow.card),
  };
  if (!onPress) return <View style={style}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [style, { opacity: pressed ? 0.85 : 1 }]}
    >
      {children}
    </Pressable>
  );
}
