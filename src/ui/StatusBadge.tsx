import { Text, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { useTheme } from './theme';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** Small colored status pill (tinted background, solid text). */
export function StatusBadge({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
}) {
  const th = useTheme();
  const c = th.colors;
  const color = tone === 'neutral' ? c.textMuted : tone === 'info' ? c.info : c[tone as 'success'];
  const bg = tone === 'neutral' ? c.surfaceAlt : color + '24';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        paddingHorizontal: th.space.sm,
        paddingVertical: 2,
        borderRadius: th.radius.pill,
        backgroundColor: bg,
      }}
    >
      {icon ? <Icon name={icon} size={12} color={color} /> : null}
      <Text numberOfLines={1} style={[th.typography.caption, { color, fontWeight: '600' }]}>
        {label}
      </Text>
    </View>
  );
}
