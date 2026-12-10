import { dayKey } from '@/lib/datetime';

export interface CalendarCell {
  key: string;
  day: number;
  inMonth: boolean;
}

/** Monday-first month grid; only as many weeks as the month needs (4-6). month is 0-based. */
export function buildMonthGrid(year: number, month: number): CalendarCell[][] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((lead + daysInMonth) / 7);
  const rows: CalendarCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const row: CalendarCell[] = [];
    for (let c = 0; c < 7; c++) {
      const d = new Date(year, month, 1 - lead + w * 7 + c);
      row.push({
        key: dayKey(d.getTime()),
        day: d.getDate(),
        inMonth: d.getMonth() === month && d.getFullYear() === year,
      });
    }
    rows.push(row);
  }
  return rows;
}

export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

/** Set of local day keys that have at least one timestamp. */
export function markedDays(timestamps: readonly (number | null)[]): Set<string> {
  const out = new Set<string>();
  for (const ts of timestamps) if (ts !== null) out.add(dayKey(ts));
  return out;
}

export function filterByDay<T>(
  items: readonly T[],
  getTs: (item: T) => number | null,
  key: string | null,
): T[] {
  if (!key) return [...items];
  return items.filter((i) => {
    const ts = getTs(i);
    return ts !== null && dayKey(ts) === key;
  });
}
