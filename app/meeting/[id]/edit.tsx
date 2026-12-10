import { useLocalSearchParams } from 'expo-router';

import { MeetingEditorScreen } from '@/features/meetings';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MeetingEditorScreen id={id} />;
}
