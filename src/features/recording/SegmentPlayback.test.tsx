import React, { useEffect } from 'react';
import { act, create } from 'react-test-renderer';
import { Text } from 'react-native';

import { PlayAllButton, SegmentPlayRow, useSegmentPlayback } from './SegmentPlayback';

const mockPb = {
  loaded: true,
  playing: false,
  finished: false,
  positionMs: 0,
  durationMs: 0,
  playUri: jest.fn(),
  pause: jest.fn(),
  resume: jest.fn(),
  stop: jest.fn(),
};
jest.mock('./playback', () => ({ usePlayback: () => mockPb }));
const mockCheck = jest.fn();
jest.mock('./audioFile', () => ({ checkAudioFile: (u: string) => mockCheck(u) }));
jest.mock('@/ui', () => {
  const RN = jest.requireActual('react-native');
  return {
    useTheme: () => ({
      space: { xs: 2, sm: 4 },
      colors: { accent: 'a', border: 'b', textMuted: 'm', textOnAccent: 'w', danger: 'r' },
      typography: { caption: {} },
    }),
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
      <RN.Pressable accessibilityLabel={label} onPress={onPress} />
    ),
  };
});

const segs = [
  { id: 's0', audioPath: 'file:///rec/m/seg-0000.aac', durationMs: 5000 },
  { id: 's1', audioPath: 'file:///rec/m/seg-0001.aac', durationMs: 3000 },
];

const holder: { ctl?: ReturnType<typeof useSegmentPlayback> } = {};
const c = () => holder.ctl as ReturnType<typeof useSegmentPlayback>;
function Harness() {
  const ctl = useSegmentPlayback(segs);
  useEffect(() => {
    holder.ctl = ctl;
  });
  return (
    <>
      <PlayAllButton ctl={ctl} />
      {segs.map((s) => (
        <SegmentPlayRow key={s.id} seg={s} ctl={ctl} />
      ))}
    </>
  );
}

const texts = (r: ReturnType<typeof create>) =>
  r.root.findAllByType(Text).map((n) => n.props.children);

beforeEach(() => {
  jest.clearAllMocks();
  mockPb.loaded = true;
  mockPb.finished = false;
  mockCheck.mockReturnValue({ ok: true, bytes: 10 });
});

describe('SegmentPlayback', () => {
  it('plays a segment after verifying the file', () => {
    let r!: ReturnType<typeof create>;
    act(() => void (r = create(<Harness />)));
    act(() => c().toggle(segs[0]));
    expect(mockCheck).toHaveBeenCalledWith(segs[0].audioPath);
    expect(mockPb.playUri).toHaveBeenCalledWith(segs[0].audioPath);
    expect(c().activeId).toBe('s0');
    r.unmount();
  });

  it('shows "Dosya bulunamadı" when the file is missing and does not play', () => {
    mockCheck.mockReturnValue({ ok: false, reason: 'missing' });
    let r!: ReturnType<typeof create>;
    act(() => void (r = create(<Harness />)));
    act(() => c().toggle(segs[0]));
    expect(mockPb.playUri).not.toHaveBeenCalled();
    expect(texts(r).flat().join(' ')).toContain('Dosya bulunamadı');
    r.unmount();
  });

  it('shows the reason when the platform rejects the source', () => {
    mockPb.playUri.mockImplementationOnce(() => {
      throw new Error('unsupported');
    });
    let r!: ReturnType<typeof create>;
    act(() => void (r = create(<Harness />)));
    act(() => c().toggle(segs[1]));
    expect(texts(r).flat().join(' ')).toContain('unsupported');
    r.unmount();
  });

  it('plays all segments in sequence', () => {
    let r!: ReturnType<typeof create>;
    act(() => void (r = create(<Harness />)));
    act(() => c().playAll());
    expect(mockPb.playUri).toHaveBeenLastCalledWith(segs[0].audioPath);
    mockPb.finished = true;
    act(() => r.update(<Harness />));
    expect(mockPb.playUri).toHaveBeenLastCalledWith(segs[1].audioPath);
    expect(c().activeId).toBe('s1');
    r.unmount();
  });
});
