import { buildMonthGrid, filterByDay, markedDays, shiftMonth } from './calendar';

describe('buildMonthGrid', () => {
  it('starts weeks on Monday and pads with adjacent days', () => {
    // December 2026 starts on Tuesday.
    const g = buildMonthGrid(2026, 11);
    expect(g).toHaveLength(5);
    expect(g[0][0]).toEqual({ key: '2026-11-30', day: 30, inMonth: false });
    expect(g[0][1]).toEqual({ key: '2026-12-01', day: 1, inMonth: true });
    expect(g[4][3].key).toBe('2026-12-31');
    expect(g.every((r) => r.length === 7)).toBe(true);
  });
  it('uses 4 weeks for a Monday-start February and 6 when needed', () => {
    expect(buildMonthGrid(2027, 1)).toHaveLength(4); // Feb 2027: Mon 1st, 28 days
    expect(buildMonthGrid(2026, 2)).toHaveLength(6); // Mar 2026? starts Sunday, 31 days
  });
});

describe('helpers', () => {
  it('shifts months across year boundaries', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
  });
  it('marks and filters days', () => {
    const a = new Date(2026, 11, 10, 9).getTime();
    const b = new Date(2026, 11, 10, 18).getTime();
    const c = new Date(2026, 11, 11, 9).getTime();
    expect([...markedDays([a, b, c, null])].sort()).toEqual(['2026-12-10', '2026-12-11']);
    const items = [{ ts: a }, { ts: b }, { ts: c }, { ts: null }];
    expect(filterByDay(items, (i) => i.ts, '2026-12-10')).toHaveLength(2);
    expect(filterByDay(items, (i) => i.ts, null)).toHaveLength(4);
  });
});
