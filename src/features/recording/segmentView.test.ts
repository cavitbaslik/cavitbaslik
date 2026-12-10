import { canRetry, formatMegabytes } from './segmentView';

describe('segmentView', () => {
  it('formats megabytes with a decimal comma', () => {
    expect(formatMegabytes(1024 * 1024 * 1.5)).toBe('1,5 MB');
    expect(formatMegabytes(0)).toBe('0,0 MB');
    expect(formatMegabytes(null)).toBe('—');
    expect(formatMegabytes(-1)).toBe('—');
  });
  it('allows retry only for failed segments', () => {
    expect(canRetry('failed')).toBe(true);
    expect(canRetry('queued')).toBe(false);
    expect(canRetry('done')).toBe(false);
  });
});
