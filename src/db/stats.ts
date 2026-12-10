import { getDb } from './client';

export interface DashboardStats {
  /** Meetings in the user's scope scheduled in the current (local) month. */
  monthMeetings: number;
  /** Meetings whose transcript is ready (status ready|done). */
  transcriptReady: number;
  /** Open actions owned by the user. */
  openActions: number;
  /** Subset of openActions past due. */
  overdueActions: number;
  /** Draft minutes of meetings the user owns, waiting for approval. */
  pendingApproval: number;
}

// Scope: meetings the user owns or participates in.
const SCOPE = `m.deleted_at IS NULL AND (m.owner_id = ?1 OR EXISTS (
  SELECT 1 FROM participants p WHERE p.meeting_id = m.id AND p.user_id = ?1 AND p.deleted_at IS NULL))`;

export async function getDashboardStats(
  userId: string,
  now: number = Date.now(),
): Promise<DashboardStats> {
  const d = new Date(now);
  const monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const monthEnd = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  const db = await getDb();
  const row = await db.get<Record<keyof DashboardStats, number>>(
    `SELECT
      (SELECT COUNT(*) FROM meetings m WHERE ${SCOPE}
         AND COALESCE(m.scheduled_at, m.created_at) >= ?2 AND COALESCE(m.scheduled_at, m.created_at) < ?3) AS monthMeetings,
      (SELECT COUNT(*) FROM meetings m WHERE ${SCOPE} AND m.status IN ('ready','done')) AS transcriptReady,
      (SELECT COUNT(*) FROM actions a WHERE a.owner_id = ?1 AND a.deleted_at IS NULL AND a.status <> 'done') AS openActions,
      (SELECT COUNT(*) FROM actions a WHERE a.owner_id = ?1 AND a.deleted_at IS NULL AND a.status <> 'done'
         AND a.due IS NOT NULL AND a.due < ?4) AS overdueActions,
      (SELECT COUNT(*) FROM minutes mi JOIN meetings m ON m.id = mi.meeting_id
         WHERE mi.deleted_at IS NULL AND mi.status = 'draft' AND m.deleted_at IS NULL AND m.owner_id = ?1) AS pendingApproval`,
    [userId, monthStart, monthEnd, now],
  );
  return (
    row ?? {
      monthMeetings: 0,
      transcriptReady: 0,
      openActions: 0,
      overdueActions: 0,
      pendingApproval: 0,
    }
  );
}
