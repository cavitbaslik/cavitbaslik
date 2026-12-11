import { type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from './theme';

type Props = {
  /** Omit when a navigator header (e.g. tab bar) already shows the title. */
  title?: string;
  children: ReactNode;
  right?: ReactNode;
  /** Tab header (AppHeader); replaces the title row and applies the top safe-area inset. */
  header?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
};

/** Screen frame: safe-area top inset, themed background, title row. */
export function Screen({ title, children, right, header, onBack, backLabel }: Props) {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: th.colors.bg,
        paddingTop: title === undefined && !header ? 0 : insets.top,
      }}
    >
      {header ?? null}
      {title === undefined || header ? null : (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: th.touch.comfortable,
            paddingHorizontal: th.layout.screenPadding,
            gap: th.space.sm,
          }}
        >
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              onPress={onBack}
              style={{ width: th.touch.min, height: th.touch.min, justifyContent: 'center' }}
            >
              <Text style={[th.typography.title, { color: th.colors.accent }]}>‹</Text>
            </Pressable>
          ) : null}
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[th.typography.title, { color: th.colors.text, flex: 1 }]}
          >
            {title}
          </Text>
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

/** 44x44 icon-ish text button for header actions. */
export function HeaderButton({
  glyph,
  label,
  onPress,
}: {
  glyph: string;
  label: string;
  onPress: () => void;
}) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: th.touch.min,
        height: th.touch.min,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[th.typography.title, { color: th.colors.text }]}>{glyph}</Text>
    </Pressable>
  );
}

export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        position: 'absolute',
        right: th.space.lg,
        bottom: th.space.lg,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: pressed ? th.colors.accentPressed : th.colors.accent,
        alignItems: 'center',
        justifyContent: 'center',
        ...th.shadow.raised,
      })}
    >
      <Text style={{ color: th.colors.textOnAccent, fontSize: 28, lineHeight: 32 }}>+</Text>
    </Pressable>
  );
}
