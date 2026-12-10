import { Text, View } from 'react-native';

import { Card } from './Card';
import { useTheme } from './theme';

type Props = {
  value: number | string | null;
  label: string;
  note?: string;
  tone?: 'default' | 'danger';
  onPress?: () => void;
};

export function StatTile({ value, label, note, tone = 'default', onPress }: Props) {
  const th = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Card onPress={onPress} accessibilityLabel={`${label}: ${value ?? ''}`}>
        <View style={{ minHeight: 56, justifyContent: 'center' }}>
          {value === null ? (
            <View
              style={{
                height: 28,
                width: 40,
                borderRadius: th.radius.sm,
                backgroundColor: th.colors.surfaceAlt,
              }}
            />
          ) : (
            <Text
              style={[
                th.typography.title,
                { color: tone === 'danger' ? th.colors.danger : th.colors.text },
              ]}
            >
              {value}
            </Text>
          )}
          <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>{label}</Text>
          {note ? (
            <Text style={[th.typography.caption, { color: th.colors.danger }]}>{note}</Text>
          ) : null}
        </View>
      </Card>
    </View>
  );
}
