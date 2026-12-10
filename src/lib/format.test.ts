import { formatDuration } from './format';

describe('formatDuration', () => {
  it('formats minutes and seconds', () => {
    expect(formatDuration(65_000)).toBe('1:05');
  });
  it('includes hours when needed', () => {
    expect(formatDuration(3_725_000)).toBe('1:02:05');
  });
  it('clamps negatives to zero', () => {
    expect(formatDuration(-5)).toBe('0:00');
  });
});
