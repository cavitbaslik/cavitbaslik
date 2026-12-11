import { Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';

import { Wordmark } from './Brand';
import { Icon } from './Icon';
import { formatBadge } from './headerLogic';
import { useTheme } from './theme';
import { brand } from './tokens';

type Props = {
  title: string;
  /** Home variant: wordmark on the left instead of a plain title. */
  home?: boolean;
  badge: number;
  initials: string;
  onBell: () => void;
  onToggleTheme: () => void;
  onAvatar: () => void;
};

/** Shared top bar of the tab screens: title/wordmark, bell + badge, theme switch, avatar. */
export function AppHeader({
  title,
  home,
  badge,
  initials,
  onBell,
  onToggleTheme,
  onAvatar,
}: Props) {
  const th = useTheme();
  const c = th.colors;
  const dark = th.name === 'dark';
  const btn = {
    width: th.touch.min,
    height: th.touch.min,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: th.touch.comfortable + th.space.sm,
        paddingHorizontal: th.layout.screenPadding,
        gap: th.space.xs,
      }}
    >
      <View style={{ flex: 1 }}>
        {home ? (
          <Wordmark />
        ) : (
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[th.typography.title, { color: c.text }]}
          >
            {title}
          </Text>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.header.notifications(badge)}
        onPress={onBell}
        style={btn}
      >
        <Icon name="notifications-outline" size={24} color={c.text} />
        {badge > 0 ? (
          <View
            style={{
              position: 'absolute',
              top: 4,
              right: 2,
              minWidth: 18,
              height: 18,
              paddingHorizontal: 4,
              borderRadius: 9,
              backgroundColor: c.danger,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1.5,
              borderColor: c.bg,
            }}
          >
            <Text
              style={{
                color: dark ? '#1D1419' : '#FFFFFF',
                fontSize: 10,
                lineHeight: 12,
                fontWeight: '700',
              }}
            >
              {formatBadge(badge)}
            </Text>
          </View>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dark ? t.header.toLight : t.header.toDark}
        onPress={onToggleTheme}
        style={btn}
      >
        <Icon name={dark ? 'sunny-outline' : 'moon-outline'} size={22} color={c.text} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.header.account}
        onPress={onAvatar}
        style={btn}
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: brand.magentaDark,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {initials ? (
            <Text style={[th.typography.label, { color: '#FFFFFF' }]}>{initials}</Text>
          ) : (
            <Icon name="person" size={18} color="#FFFFFF" />
          )}
        </View>
      </Pressable>
    </View>
  );
}
