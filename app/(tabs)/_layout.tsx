import { Tabs } from 'expo-router';

import { t } from '@/i18n';

export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: t.tabs.home }} />
      <Tabs.Screen name="meetings" options={{ title: t.tabs.meetings }} />
      <Tabs.Screen name="record" options={{ title: t.tabs.record }} />
      <Tabs.Screen name="memory" options={{ title: t.tabs.memory }} />
      <Tabs.Screen name="actions" options={{ title: t.tabs.actions }} />
    </Tabs>
  );
}
