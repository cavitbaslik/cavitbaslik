import { describeError, formatEntry, trimLog } from './errorLog';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

describe('errorLog', () => {
  it('formats entries with timestamp and message', () => {
    const s = formatEntry('x', new Error('boom'), new Date('2026-01-01T00:00:00Z'));
    expect(s).toContain('[2026-01-01T00:00:00.000Z] x');
    expect(s).toContain('boom');
  });
  it('describes non-Error values', () => {
    expect(describeError('plain')).toBe('plain');
    expect(describeError({ a: 1 })).toBe('{"a":1}');
  });
  it('trims to the newest entries on an entry boundary', () => {
    const log = '[a]\nold\n\n[b]\nnew\n\n';
    const out = trimLog(log, 12);
    expect(out.startsWith('[b]')).toBe(true);
    expect(trimLog(log, 1000)).toBe(log);
  });
});
