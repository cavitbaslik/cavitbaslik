import { useLocalSearchParams } from 'expo-router';

import { RecordScreen } from '@/features/recording';
import { TabHeader } from '@/features/shell';
import { t } from '@/i18n';
import { Screen } from '@/ui/Screen';

export default function RecordTab() {
  const { meetingId } = useLocalSearchParams<{ meetingId?: string }>();
  // The active recording view owns the whole screen (no tab header, tab bar hidden).
  if (meetingId) return <RecordScreen />;
  return (
    <Screen header={<TabHeader title={t.tabs.record} />}>
      <RecordScreen />
    </Screen>
  );
}
