import { Text, View } from 'react-native';

import { Button } from './Button';
import { useTheme } from './theme';

type Props = { message: string; actionLabel?: string; onAction?: () => void };

export function EmptyState({ message, actionLabel, onAction }: Props) {
  const th = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: th.space.xxl, gap: th.space.lg }}>
      <Text style={[th.typography.heading, { color: th.colors.textMuted, textAlign: 'center' }]}>
        {message}
      </Text>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
  retryLabel,
}: {
  message: string;
  onRetry: () => void;
  retryLabel: string;
}) {
  const th = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: th.space.xxl, gap: th.space.lg }}>
      <Text
        accessibilityRole="alert"
        style={[th.typography.body, { color: th.colors.danger, textAlign: 'center' }]}
      >
        {message}
      </Text>
      <Button label={retryLabel} variant="secondary" onPress={onRetry} />
    </View>
  );
}
