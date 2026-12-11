import { Text, View } from 'react-native';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { useTheme } from './theme';

type Props = { message: string; actionLabel?: string; onAction?: () => void; icon?: IconName };

export function EmptyState({ message, actionLabel, onAction, icon = 'file-tray-outline' }: Props) {
  const th = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: th.space.xxl, gap: th.space.lg }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: th.colors.accentSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={30} color={th.colors.accent} />
      </View>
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
      <Icon name="alert-circle-outline" size={36} color={th.colors.danger} />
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
