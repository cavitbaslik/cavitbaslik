import { Tabs } from 'expo-router';

import { useRecordingStore } from '@/features/recording';
import { t } from '@/i18n';

export default function TabsLayout() {
  // Recording mode hides the tab bar (docs/design/SCREENS.md §4).
  const recording = useRecordingStore((s) => s.snapshot.state !== 'idle');
  return (
    <Tabs screenOptions={{ tabBarStyle: recording ? { display: 'none' } : undefined }}>
      <Tabs.Screen name="index" options={{ title: t.tabs.home }} />
      <Tabs.Screen name="meetings" options={{ title: t.tabs.meetings }} />
      <Tabs.Screen name="record" options={{ title: t.tabs.record }} />
      <Tabs.Screen name="memory" options={{ title: t.tabs.memory }} />
      <Tabs.Screen name="actions" options={{ title: t.tabs.actions }} />
    </Tabs>
  );
}
