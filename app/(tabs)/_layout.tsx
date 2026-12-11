import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { useRecordingStore } from '@/features/recording';
import { t } from '@/i18n';
import { Icon, type IconName } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';
import { shadow } from '@/ui/tokens';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['home-outline', 'home'],
  meetings: ['calendar-outline', 'calendar'],
  memory: ['sparkles-outline', 'sparkles'],
  actions: ['checkbox-outline', 'checkbox'],
};

export default function TabsLayout() {
  const th = useTheme();
  const c = th.colors;
  // Recording mode hides the tab bar (docs/design/SCREENS.md §4).
  const recording = useRecordingStore((s) => s.snapshot.state !== 'idle');
  const icon = (name: string) =>
    function TabIcon({ focused }: { focused: boolean }) {
      const [off, on] = ICONS[name]!;
      return <Icon name={focused ? on : off} size={24} color={focused ? c.accent : c.textMuted} />;
    };
  return (
    <Tabs
      screenOptions={{
        headerShown: false, // each tab renders the shared TabHeader itself
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: recording
          ? { display: 'none' }
          : { backgroundColor: c.tabBar, borderTopColor: c.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t.tabs.home, tabBarIcon: icon('index') }} />
      <Tabs.Screen
        name="meetings"
        options={{ title: t.tabs.meetings, tabBarIcon: icon('meetings') }}
      />
      <Tabs.Screen
        name="record"
        options={{
          title: t.tabs.record,
          tabBarIcon: () => (
            <View
              style={{
                width: 48,
                height: 48,
                marginTop: -16,
                borderRadius: 24,
                backgroundColor: '#C2185B',
                alignItems: 'center',
                justifyContent: 'center',
                ...shadow.record,
              }}
            >
              <Icon name="mic" size={26} color="#FFFFFF" />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="memory" options={{ title: t.tabs.memory, tabBarIcon: icon('memory') }} />
      <Tabs.Screen
        name="actions"
        options={{ title: t.tabs.actions, tabBarIcon: icon('actions') }}
      />
    </Tabs>
  );
}
