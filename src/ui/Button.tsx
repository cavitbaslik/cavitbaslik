import { ActivityIndicator, Pressable, Text } from 'react-native';

import { useTheme } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  fullWidth,
}: Props) {
  const th = useTheme();
  const c = th.colors;
  const bg =
    variant === 'primary'
      ? c.accent
      : variant === 'secondary'
        ? c.accentSoft
        : variant === 'danger'
          ? c.danger
          : 'transparent';
  const fg = variant === 'primary' || variant === 'danger' ? c.textOnAccent : c.accent;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: size === 'lg' ? 56 : th.touch.comfortable,
        paddingHorizontal: th.space.xl,
        borderRadius: th.radius.pill,
        backgroundColor: pressed && variant === 'primary' ? c.accentPressed : bg,
        opacity: off ? 0.5 : 1,
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: fullWidth ? 'stretch' : 'flex-start',
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[th.typography.bodyStrong, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}
