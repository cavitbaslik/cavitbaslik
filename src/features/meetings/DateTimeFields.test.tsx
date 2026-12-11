import React from 'react';
import { Platform } from 'react-native';
import { act, create } from 'react-test-renderer';

import { DateTimeFields } from './DateTimeFields';

const mockOpen = jest.fn();
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: (o: unknown) => mockOpen(o) },
}));
it('opens the system picker and writes the picked value; typing still works', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const onChange = jest.fn();
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(<DateTimeFields date="10.12.2026" time="" onChange={onChange} />);
  });
  const btn = (label: string) =>
    tree.root.findAll(
      (n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === label,
    )[0];
  await act(async () => btn('Saat seç').props.onPress());
  const opts = mockOpen.mock.calls[0][0] as {
    mode: string;
    onChange: (e: { type: string }, d: Date) => void;
  };
  expect(opts.mode).toBe('time');
  opts.onChange({ type: 'set' }, new Date(2026, 11, 10, 8, 5));
  expect(onChange).toHaveBeenCalledWith({ date: '10.12.2026', time: '08:05' });
  const input = tree.root.findAll(
    (n) => n.props.onChangeText && n.props.placeholder === 'SS:DD',
  )[0];
  input.props.onChangeText('09:30');
  expect(onChange).toHaveBeenLastCalledWith({ date: '10.12.2026', time: '09:30' });
});
