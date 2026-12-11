// Pure helpers for the app header (bell badge, avatar initials).

/** Bell badge = awaiting approval + overdue actions. Null/undefined stats count as 0. */
export function notificationCount(
  stats: { pendingApproval?: number; overdueActions?: number } | null | undefined,
): number {
  const n = (stats?.pendingApproval ?? 0) + (stats?.overdueActions ?? 0);
  return n > 0 ? n : 0;
}

export function formatBadge(n: number): string {
  return n > 99 ? '99+' : String(n);
}

/** Up to two initials (first + last word), locale-aware upper case. "" for empty names. */
export function initials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const pick = (w: string) => Array.from(w)[0]!.toLocaleUpperCase('tr-TR');
  if (words.length === 1) return pick(words[0]!);
  return pick(words[0]!) + pick(words[words.length - 1]!);
}
