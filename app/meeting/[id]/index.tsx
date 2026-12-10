import { useLocalSearchParams } from 'expo-router';

import { MeetingDetailScreen } from '@/features/meetings';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MeetingDetailScreen id={id} />;
}
