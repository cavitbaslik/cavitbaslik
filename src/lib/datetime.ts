import { t } from '@/i18n';

export const DAY_MS = 86_400_000;

const pad2 = (n: number) => String(n).padStart(2, '0');

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Adds calendar days (DST-safe), preserving the time of day. */
export function addDays(ts: number, n: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

export function isSameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}

/** Local-day key, e.g. 2026-12-09. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export const formatDateInput = (ts: number): string => {
  const d = new Date(ts);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
};

export const formatTimeInput = (ts: number): string => {
  const d = new Date(ts);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

/** Parses GG.AA.YYYY (also accepts / or -). Returns local midnight, or null if not a real date. */
export function parseDateInput(text: string): number | null {
  const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text.trim());
  if (!m) return null;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return d.getTime();
}

/** Parses SS:DD into minutes since midnight, or null. */
export function parseTimeInput(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const [h, min] = [Number(m[1]), Number(m[2])];
  return h > 23 || min > 59 ? null : h * 60 + min;
}

export function combineDateTime(dateMs: number, minutes: number): number {
  const d = new Date(dateMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, minutes).getTime();
}

export interface QuickTimes {
  now: number;
  inOneHour: number;
  tomorrow9: number;
}

/** "Şimdi / 1 saat sonra / Yarın 09:00" shortcuts (minutes are rounded down). */
export function quickTimes(now: number): QuickTimes {
  const base = Math.floor(now / 60_000) * 60_000;
  return {
    now: base,
    inOneHour: base + 3_600_000,
    tomorrow9: combineDateTime(addDays(startOfDay(now), 1), 9 * 60),
  };
}

/** Due-date shortcuts for actions: end of today / tomorrow / next week (all 17:00). */
export function dueShortcuts(now: number): { today: number; tomorrow: number; nextWeek: number } {
  const day = startOfDay(now);
  const at = (n: number) => combineDateTime(addDays(day, n), 17 * 60);
  return { today: at(0), tomorrow: at(1), nextWeek: at(7) };
}

export function monthTitle(year: number, month: number): string {
  return `${t.date.months[month]} ${year}`;
}

/** "Bugün 10:00", "Yarın 09:00", otherwise "12 Ara 10:00". */
export function formatWhen(ts: number | null, now: number): string {
  if (ts === null) return t.date.noDate;
  const diff = Math.round((startOfDay(ts) - startOfDay(now)) / DAY_MS);
  const time = formatTimeInput(ts);
  if (diff === 0) return `${t.common.today} ${time}`;
  if (diff === 1) return `${t.common.tomorrow} ${time}`;
  if (diff === -1) return `${t.common.yesterday} ${time}`;
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return `${d.getDate()} ${t.date.months[d.getMonth()].slice(0, 3)}${sameYear ? '' : ` ${d.getFullYear()}`} ${time}`;
}

/** Date only (no clock), for action due dates. */
export function formatDayOnly(ts: number, now: number): string {
  const diff = Math.round((startOfDay(ts) - startOfDay(now)) / DAY_MS);
  if (diff === 0) return t.common.today;
  if (diff === 1) return t.common.tomorrow;
  if (diff === -1) return t.common.yesterday;
  const d = new Date(ts);
  return `${d.getDate()} ${t.date.months[d.getMonth()].slice(0, 3)}${d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`}`;
}
