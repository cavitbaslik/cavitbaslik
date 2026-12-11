import { formatDateInput, formatTimeInput } from '@/lib/datetime';
import { t } from '@/i18n';

/** "Toplantı 10.12 14:30" — default title of a quick (unnamed) recording. */
export function quickMeetingTitle(now: number): string {
  return `${t.record.quickTitlePrefix} ${formatDateInput(now).slice(0, 5)} ${formatTimeInput(now)}`;
}

/** Normalizes a team name; returns an error key or the trimmed name. */
export function checkTeamName(
  name: string,
  existing: readonly string[],
  ignore?: string,
): { ok: true; name: string } | { ok: false; error: 'teamName' | 'teamDuplicate' } {
  const n = name.trim();
  if (!n) return { ok: false, error: 'teamName' };
  const lower = n.toLocaleLowerCase('tr');
  const dup = existing.some((x) => x !== ignore && x.trim().toLocaleLowerCase('tr') === lower);
  return dup ? { ok: false, error: 'teamDuplicate' } : { ok: true, name: n };
}
