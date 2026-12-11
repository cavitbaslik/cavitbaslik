import React from 'react';
import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';

import { TeamsScreen } from './TeamsScreen';

const mockCreate = jest.fn(async (n: string) => ({ id: 't2', name: n }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => false },
}));
jest.mock('@/features/meetings', () => ({
  useTeams: () => ({ data: [{ id: 't1', name: 'Satış' }], isLoading: false }),
  useCreateTeam: () => ({ mutateAsync: mockCreate }),
  useRenameTeam: () => ({ mutateAsync: jest.fn() }),
  useDeleteTeam: () => ({ mutate: jest.fn() }),
}));

it('lists teams, shows the invite placeholder and creates a team via the modal', async () => {
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(<TeamsScreen />);
  });
  const json = tree.root
    .findAllByType(Text)
    .map((x) => [x.props.children].flat().join(''))
    .join('|');
  expect(json).toContain('Satış');
  expect(json).toContain('Davet kodu: yakında');
  const btn = (label: string) =>
    tree.root.findAll(
      (n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === label,
    )[0];
  await act(async () => btn('+ Yeni grup').props.onPress());
  const input = tree.root.findAll((n) => n.props.onChangeText && n.props.autoFocus)[0];
  await act(async () => input.props.onChangeText(' Ar-Ge '));
  await act(async () => btn('Ekle').props.onPress());
  expect(mockCreate).toHaveBeenCalledWith('Ar-Ge');
});
