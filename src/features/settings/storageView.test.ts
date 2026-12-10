import { deletableSuggestions, formatBytes, totalReclaimable, usageFraction } from './storageView';

describe('storageView', () => {
  it('clamps the usage fraction', () => {
    expect(usageFraction(1, 4)).toBe(0.25);
    expect(usageFraction(9, 4)).toBe(1);
    expect(usageFraction(-1, 4)).toBe(0);
    expect(usageFraction(1, 0)).toBe(1);
  });
  it('formats bytes in KB/MB/GB', () => {
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1.5 * 1024 ** 2)).toBe('1,5 MB');
    expect(formatBytes(1.25 * 1024 ** 3)).toBe('1,25 GB');
  });
  it('sums reclaimable bytes and filters deletable items', () => {
    const items = [
      { kind: 'audio' as const, id: 'a', path: '/a', bytes: 10 },
      { kind: 'model' as const, id: 'm', path: '/m', bytes: 90 },
    ];
    expect(totalReclaimable(items)).toBe(100);
    expect(deletableSuggestions(items).map((i) => i.id)).toEqual(['a']);
  });
});
