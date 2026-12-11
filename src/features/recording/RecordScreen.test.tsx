import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';

import { RecordScreen } from './RecordScreen';

// Native modules are mocked; the goal is to prove that rendering the screen and pressing the
// record button never throws (a release-build crash before the permission prompt).
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ meetingId: 'm1' }),
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/meetings', () => ({
  useMeeting: () => ({ data: { title: 'Test', location_mode: 'in_person' } }),
}));
jest.mock('@/db', () => ({
  meetingsRepo: { update: jest.fn(async () => undefined) },
  segmentsRepo: { listWithAudio: jest.fn(async () => []) },
}));
const mockPermission = jest.fn();
let mockPrepareFails = false;
jest.mock('expo-audio', () => ({
  AudioModule: {
    AudioRecorder: class {
      uri = 'file:///a.aac';
      prepareToRecordAsync = async () => {
        if (mockPrepareFails) throw new Error('prepare failed');
      };
      record = () => undefined;
      pause = () => undefined;
      stop = async () => undefined;
      getStatus = () => ({ durationMillis: 0, metering: -60 });
    },
  },
  AudioQuality: { MEDIUM: 1 },
  IOSOutputFormat: { MPEG4AAC: 'aac ' },
  getRecordingPermissionsAsync: async () => ({ granted: false }),
  requestRecordingPermissionsAsync: () => mockPermission(),
  requestNotificationPermissionsAsync: async () => ({ granted: true }),
  setAudioModeAsync: async () => undefined,
}));
jest.mock('expo-file-system', () => ({
  Paths: { document: 'file:///doc/', availableDiskSpace: 10e9 },
  Directory: class {
    uri: string;
    exists = false;
    constructor(...p: string[]) {
      this.uri = p.join('/');
    }
    create() {}
    list() {
      return [];
    }
  },
  File: class {
    exists = false;
    size = 0;
    uri: string;
    constructor(u: string) {
      this.uri = u;
    }
  },
}));
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///doc/',
  getInfoAsync: async () => ({ exists: false }),
  getFreeDiskStorageAsync: async () => 10e9,
}));

describe('RecordScreen', () => {
  it('renders and survives pressing record (permission denied path)', async () => {
    mockPermission.mockResolvedValue({ granted: false });
    let tree!: ReturnType<typeof create>;
    await act(async () => {
      tree = create(
        <QueryClientProvider client={new QueryClient()}>
          <RecordScreen />
        </QueryClientProvider>,
      );
    });
    const btn = tree.root.findAll(
      (n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function',
    )[0];
    await act(async () => {
      btn.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).toBeTruthy();
  });

  it('shows an error message instead of crashing when the recorder fails', async () => {
    mockPermission.mockResolvedValue({ granted: true });
    mockPrepareFails = true;
    let tree!: ReturnType<typeof create>;
    await act(async () => {
      tree = create(
        <QueryClientProvider client={new QueryClient()}>
          <RecordScreen />
        </QueryClientProvider>,
      );
    });
    const btn = tree.root.findAll(
      (n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function',
    )[0];
    await act(async () => {
      btn.props.onPress();
    });
    expect(JSON.stringify(tree.toJSON())).toContain('Kayıt başlatılamadı');
    mockPrepareFails = false;
  });
});
