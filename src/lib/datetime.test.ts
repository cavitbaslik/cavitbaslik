import {
  addDays,
  combineDateTime,
  dayKey,
  dueShortcuts,
  formatDateInput,
  formatDayOnly,
  formatTimeInput,
  formatWhen,
  parseDateInput,
  parseTimeInput,
  quickTimes,
} from './datetime';

const NOW = new Date(2026, 11, 10, 14, 30, 45).getTime();

describe('parse', () => {
  it('parses valid dates and rejects impossible ones', () => {
    expect(parseDateInput('10.12.2026')).toBe(new Date(2026, 11, 10).getTime());
    expect(parseDateInput('1/2/2026')).toBe(new Date(2026, 1, 1).getTime());
    expect(parseDateInput('31.02.2026')).toBeNull();
    expect(parseDateInput('abc')).toBeNull();
    expect(parseDateInput('')).toBeNull();
  });
  it('parses times', () => {
    expect(parseTimeInput('09:05')).toBe(545);
    expect(parseTimeInput('9:05')).toBe(545);
    expect(parseTimeInput('24:00')).toBeNull();
    expect(parseTimeInput('12:60')).toBeNull();
    expect(parseTimeInput('1200')).toBeNull();
  });
  it('round-trips through format helpers', () => {
    const ts = combineDateTime(parseDateInput('05.03.2027')!, parseTimeInput('08:15')!);
    expect(formatDateInput(ts)).toBe('05.03.2027');
    expect(formatTimeInput(ts)).toBe('08:15');
  });
});

describe('shortcuts', () => {
  it('computes now / +1h / tomorrow 09:00', () => {
    const q = quickTimes(NOW);
    expect(q.now).toBe(new Date(2026, 11, 10, 14, 30).getTime());
    expect(q.inOneHour).toBe(new Date(2026, 11, 10, 15, 30).getTime());
    expect(q.tomorrow9).toBe(new Date(2026, 11, 11, 9, 0).getTime());
  });
  it('computes due shortcuts', () => {
    const d = dueShortcuts(NOW);
    expect(d.today).toBe(new Date(2026, 11, 10, 17).getTime());
    expect(d.nextWeek).toBe(new Date(2026, 11, 17, 17).getTime());
  });
});

describe('format', () => {
  it('builds day keys and adds days across month ends', () => {
    expect(dayKey(NOW)).toBe('2026-12-10');
    expect(dayKey(addDays(NOW, 22))).toBe('2027-01-01');
  });
  it('formats relative labels', () => {
    expect(formatWhen(NOW, NOW)).toBe('Bugün 14:30');
    expect(formatWhen(addDays(NOW, 1), NOW)).toBe('Yarın 14:30');
    expect(formatWhen(addDays(NOW, 5), NOW)).toBe('15 Ara 14:30');
    expect(formatWhen(null, NOW)).toBe('Tarih yok');
    expect(formatDayOnly(addDays(NOW, -1), NOW)).toBe('Dün');
    expect(formatDayOnly(addDays(NOW, 40), NOW)).toBe('19 Oca 2027');
  });
});
