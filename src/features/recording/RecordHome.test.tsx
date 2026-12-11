import React from 'react';
import { act, create } from 'react-test-renderer';

import { RecordHome } from './RecordScreen';

const mockReplace = jest.fn();
const mockMutate = jest.fn((_: unknown, o: { onSuccess: (m: { id: string }) => void }) =>
  o.onSuccess({ id: 'new1' }),
);
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  router: {
    push: jest.fn(),
    replace: (p: string) => mockReplace(p),
    back: jest.fn(),
    canGoBack: () => false,
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/meetings', () => ({
  useMeeting: () => ({ data: null }),
  useQuickMeeting: () => ({ mutate: mockMutate, isPending: false }),
  useMeetingList: () => ({
    data: [{ id: 'p1', title: 'Haftalık', scheduled_at: Date.now() + 3_600_000 }],
  }),
}));
jest.mock('./RecordingController', () => ({
  recordingController: {},
  selectTimeline: () => [],
  useRecordingStore: () => null,
}));

it('quick record creates a meeting and opens the recorder; planned meeting can be picked', async () => {
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(<RecordHome />);
  });
  const press = (label: string) =>
    tree.root
      .findAll(
        (n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === label,
      )[0]
      .props.onPress();
  const json = JSON.stringify(tree.toJSON());
  expect(json).toContain('Hızlı kayıt');
  expect(json).toContain('Planlı toplantı seç');
  expect(json).toContain('Yeni toplantı oluştur');
  await act(async () => press('● Hızlı kayıt'));
  expect(mockReplace).toHaveBeenCalledWith('/record?meetingId=new1&autostart=1');
  await act(async () => press('Haftalık'));
  expect(mockReplace).toHaveBeenCalledWith('/record?meetingId=p1&autostart=1');
});
