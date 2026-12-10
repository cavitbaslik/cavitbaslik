import { startOfDay, DAY_MS } from '@/lib/datetime';
import type { ActionRow, ActionStatus } from '@/db';

export type DueState = 'none' | 'overdue' | 'soon' | 'later';

export const DUE_SOON_MS = 3 * DAY_MS;

export function dueState(a: Pick<ActionRow, 'due' | 'status'>, now: number): DueState {
  if (a.due === null) return 'none';
  if (a.status === 'done') return 'later';
  if (a.due < now) return 'overdue';
  return a.due - now <= DUE_SOON_MS ? 'soon' : 'later';
}

/** Whole calendar days past due (>= 1 for overdue items due on an earlier day, else 0). */
export function daysOverdue(due: number, now: number): number {
  return Math.max(0, Math.round((startOfDay(now) - startOfDay(due)) / DAY_MS));
}

/** Checkbox behaviour: done -> open, anything else -> done. */
export function toggleStatus(s: ActionStatus): ActionStatus {
  return s === 'done' ? 'open' : 'done';
}

export function validateActionTitle(title: string): boolean {
  return title.trim().length > 0;
}
