// Turns final-report actions into action rows to create (pure; the screen persists them via actionsRepo).
import { norm } from '@/ai/summarize/FinalReportBuilder';
import type { ReportAction } from '@/ai/summarize/schema';

export interface PlanParticipant {
  name: string;
  userId: string | null;
}
export interface PlannedAction {
  title: string;
  ownerId: string | null;
  /** epoch ms (local noon of the due date) */
  due: number | null;
}

const first = (s: string) => norm(s).split(' ')[0] ?? '';

/** Exact name, otherwise unique first-name match. */
export function matchParticipant(who: string, ps: PlanParticipant[]): PlanParticipant | null {
  const n = norm(who);
  if (!n) return null;
  const exact = ps.filter((p) => norm(p.name) === n);
  if (exact.length === 1) return exact[0]!;
  const byFirst = ps.filter((p) => first(p.name) === first(who));
  return byFirst.length === 1 ? byFirst[0]! : null;
}

export function isoToEpoch(iso: string | null | undefined): number | null {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime();
}

/** `existingTitles`: titles of actions already on the meeting; duplicates are skipped (also within the plan). */
export function planActions(
  actions: ReportAction[],
  participants: PlanParticipant[],
  existingTitles: string[],
): PlannedAction[] {
  const seen = new Set(existingTitles.map((x) => norm(x.split(' — ')[0] ?? x)));
  const out: PlannedAction[] = [];
  for (const a of actions) {
    const key = norm(a.what);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const p = matchParticipant(a.who, participants);
    // Owner matched to a real user -> assign; otherwise keep the spoken name in the title.
    const ownerId = p?.userId ?? null;
    const label = !ownerId && a.who.trim() ? ` — ${p?.name ?? a.who.trim()}` : '';
    out.push({ title: `${a.what.trim()}${label}`, ownerId, due: isoToEpoch(a.due) });
  }
  return out;
}
