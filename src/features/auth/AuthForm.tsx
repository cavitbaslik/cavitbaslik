import { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';

import { Wordmark } from '@/ui/Brand';
import { useTheme } from '@/ui/theme';
import type { Theme } from '@/ui/tokens';

export function useAuthTheme(): Theme {
  return useTheme();
}

export function AuthScreen({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const th = useAuthTheme();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: th.colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          padding: th.layout.screenPadding,
          paddingTop: th.space.xxxl,
          gap: th.space.md,
          maxWidth: th.layout.maxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ paddingBottom: th.space.md }}>
          <Wordmark size={44} />
        </View>
        <Text style={[th.typography.display, { color: th.colors.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[th.typography.body, { color: th.colors.textMuted }]}>{subtitle}</Text>
        ) : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Field({
  label,
  error,
  ...rest
}: TextInputProps & { label: string; error?: string }) {
  const th = useAuthTheme();
  return (
    <View style={{ gap: th.space.xs }}>
      <Text style={[th.typography.label, { color: th.colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={th.colors.textMuted}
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
        ]}
        {...rest}
      />
      {error ? (
        <Text style={[th.typography.caption, { color: th.colors.danger }]}>{error}</Text>
      ) : null}
    </View>
  );
}

type Variant = 'primary' | 'secondary' | 'link';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
}) {
  const th = useAuthTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        {
          minHeight: th.touch.min,
          borderRadius: th.radius.md,
          opacity: disabled ? 0.5 : 1,
          backgroundColor: primary
            ? pressed
              ? th.colors.accentPressed
              : th.colors.accent
            : variant === 'secondary'
              ? th.colors.surface
              : 'transparent',
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: th.colors.border,
        },
      ]}
    >
      <Text
        style={[
          th.typography.bodyStrong,
          {
            color: primary
              ? th.colors.textOnAccent
              : variant === 'link'
                ? th.colors.accent
                : th.colors.text,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ErrorText({ children }: { children?: string }) {
  const th = useAuthTheme();
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={[th.typography.body, { color: th.colors.danger }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
});
