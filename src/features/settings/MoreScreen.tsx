import { Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import { go, goBack } from '@/lib/nav';
import { Screen } from '@/ui/Screen';
import { useTheme } from '@/ui/theme';

/** "Daha Fazla" menu. Analytics / Admin / Teams entries arrive in later phases. */
export function MoreScreen() {
  const th = useTheme();
  return (
    <Screen title={t.settings.moreTitle} onBack={goBack} backLabel={t.common.close}>
      <View style={{ padding: th.layout.screenPadding, gap: th.space.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.settings.teams}
          onPress={() => go('/teams')}
          style={{
            minHeight: th.touch.comfortable,
            justifyContent: 'center',
            paddingHorizontal: th.space.lg,
            borderRadius: th.radius.md,
            backgroundColor: th.colors.surface,
            borderWidth: 1,
            borderColor: th.colors.border,
          }}
        >
          <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
            {t.settings.teams}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.settings.title}
          onPress={() => go('/settings')}
          style={{
            minHeight: th.touch.comfortable,
            justifyContent: 'center',
            paddingHorizontal: th.space.lg,
            borderRadius: th.radius.md,
            backgroundColor: th.colors.surface,
            borderWidth: 1,
            borderColor: th.colors.border,
          }}
        >
          <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
            {t.settings.title}
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}
