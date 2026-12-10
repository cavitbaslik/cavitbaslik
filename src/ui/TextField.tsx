import { Text, TextInput, type TextInputProps, View } from 'react-native';

import { useTheme } from './theme';

export function TextField({
  label,
  error,
  ...rest
}: TextInputProps & { label: string; error?: string }) {
  const th = useTheme();
  return (
    <View style={{ gap: th.space.xs, flexShrink: 1 }}>
      <Text style={[th.typography.label, { color: th.colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={th.colors.textMuted}
        {...rest}
        style={[
          th.typography.body,
          {
            minHeight: th.touch.comfortable,
            borderWidth: 1,
            borderColor: error ? th.colors.danger : th.colors.border,
            borderRadius: th.radius.md,
            paddingHorizontal: th.space.md,
            backgroundColor: th.colors.surface,
            color: th.colors.text,
          },
          rest.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: th.space.md },
        ]}
      />
      {error ? (
        <Text
          accessibilityRole="alert"
          style={[th.typography.caption, { color: th.colors.danger }]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
