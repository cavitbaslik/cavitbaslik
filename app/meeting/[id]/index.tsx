import { useLocalSearchParams } from 'expo-router';

import { MeetingDetailScreen } from '@/features/meetings';
import { summaryFromParams } from '@/features/recording/savedSummary';

export default function Screen() {
  const params = useLocalSearchParams<Record<string, string>>();
  return <MeetingDetailScreen id={params.id} saved={summaryFromParams(params)} />;
}
