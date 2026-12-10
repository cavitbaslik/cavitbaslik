import { normalizeLevel, pushLevel } from './level';
import {
  importedFileName,
  inProgressBaseName,
  meetingRecordingDir,
  nextSegmentIndex,
  parseInProgressName,
  parseSegmentFileName,
  segmentFileName,
} from './naming';
import { detectOrphans, estimateDurationMs } from './orphans';
import {
  SEGMENT_MS,
  isUsableSegment,
  segmentIndexAt,
  shouldPrepareNext,
  shouldRotate,
} from './segmentPlan';
import { buildTimeline } from './timeline';

describe('segmentPlan', () => {
  it('is 5 minutes by default', () => expect(SEGMENT_MS).toBe(300000));
  it('prepares ahead and rotates at the boundary', () => {
    expect(shouldPrepareNext(296999, 300000)).toBe(false);
    expect(shouldPrepareNext(297000, 300000)).toBe(true);
    expect(shouldRotate(299999, 300000)).toBe(false);
    expect(shouldRotate(300000, 300000)).toBe(true);
  });
  it('maps elapsed to index and filters tiny segments', () => {
    expect(segmentIndexAt(0)).toBe(0);
    expect(segmentIndexAt(300000)).toBe(1);
    expect(segmentIndexAt(-5)).toBe(0);
    expect(isUsableSegment(100, 10)).toBe(false);
    expect(isUsableSegment(1000, 0)).toBe(false);
    expect(isUsableSegment(1000, 10)).toBe(true);
  });
});

describe('naming', () => {
  it('round-trips in-progress names', () => {
    const n = `${inProgressBaseName('abc-123', 7)}.aac`;
    expect(parseInProgressName(n)).toEqual({ meetingId: 'abc-123', idx: 7, ext: '.aac' });
    expect(parseInProgressName('seg-0001.aac')).toBeNull();
    expect(parseInProgressName('rec-x_1.txt')).toBeNull();
  });
  it('builds sortable segment names', () => {
    expect(segmentFileName(3, '.m4a')).toBe('seg-0003.m4a');
    expect(parseSegmentFileName('seg-0012.aac')).toBe(12);
    expect(parseSegmentFileName('foo.aac')).toBeNull();
  });
  it('computes next index', () => {
    expect(nextSegmentIndex([])).toBe(0);
    expect(nextSegmentIndex(['seg-0000.aac', 'seg-0004.aac', 'x'])).toBe(5);
  });
  it('names imports as segment 0 with sanitized extension', () => {
    expect(importedFileName('Toplantı Kaydı.MP3')).toBe('seg-0000.mp3');
    expect(importedFileName('noext')).toBe('seg-0000.m4a');
  });
  it('joins dirs without double slashes', () => {
    expect(meetingRecordingDir('file:///a/recordings/', 'm1')).toBe('file:///a/recordings/m1');
  });
});

describe('orphans', () => {
  const f = (name: string, size = 10) => ({ name, path: `/x/${name}`, size });
  it('detects only recorder files, skipping active ones, sorted', () => {
    const files = [
      f('rec-b_1.aac'),
      f('rec-a_2.aac'),
      f('rec-a_0.aac'),
      f('other.aac'),
      f('rec-c_0.m4a'),
    ];
    const res = detectOrphans(files, new Set(['rec-c_0.m4a']));
    expect(res.map((o) => `${o.meetingId}:${o.idx}`)).toEqual(['a:0', 'a:2', 'b:1']);
  });
  it('estimates duration from size at 32 kbps', () => {
    expect(estimateDurationMs(4000, 32000)).toBe(1000);
    expect(estimateDurationMs(0, 32000)).toBe(0);
    expect(estimateDurationMs(10, 0)).toBe(0);
  });
});

describe('level', () => {
  it('normalizes dB', () => {
    expect(normalizeLevel(undefined)).toBe(0);
    expect(normalizeLevel(-160)).toBe(0);
    expect(normalizeLevel(0)).toBe(1);
    expect(normalizeLevel(-30)).toBeCloseTo(0.5);
  });
  it('keeps a bounded history', () => {
    expect(pushLevel([1, 2, 3], 4, 3)).toEqual([2, 3, 4]);
  });
});

describe('timeline', () => {
  it('lists closed segments then the live one', () => {
    const items = buildTimeline([{ idx: 0, startMs: 0, durationMs: 300000, path: 'p', bytes: 1 }], {
      idx: 1,
      startMs: 300000,
    });
    expect(items.map((i) => i.status)).toEqual(['queued', 'recording']);
    expect(buildTimeline([], null)).toEqual([]);
  });
});
