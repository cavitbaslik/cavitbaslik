// Minutes workflow on top of repositories (no SQL here). Local write first; Gemini only for the narrative.
import { FinalReportBuilder, type FinalReport } from '@/ai/summarize/FinalReportBuilder';
import { readStoredReport, type Report } from '@/ai/summarize/schema';
import { getGeminiSummarizer } from '@/ai/summarize/routing';
import {
  actionsRepo,
  meetingsRepo,
  minutesRepo,
  participantsRepo,
  segmentsRepo,
  type MinutesRow,
  type SegmentRow,
} from '@/db';
import { t } from '@/i18n';
import { formatDateInput, formatTimeInput } from '@/lib/datetime';

import { planActions } from './actionPlan';
import {
  buildMinutesDoc,
  parseContent,
  serializeContent,
  type MinutesContent,
  type MinutesDoc,
} from './templates';

const SETTLED: SegmentRow['status'][] = ['summarized', 'done'];

/** Slice reports in order; skipped (no engine) and empty ones excluded. */
export function usableReports(segments: SegmentRow[]): Report[] {
  return [...segments]
    .sort((a, b) => a.idx - b.idx)
    .map((s) => readStoredReport(s.report_json))
    .filter((r): r is Report => !!r && !r.skipped && (!!r.summary || r.actions.length > 0));
}

/** All slices finished (summarized/done) and at least one has content. */
export function readyForFinal(segments: SegmentRow[]): boolean {
  return (
    segments.length > 0 &&
    segments.every((s) => SETTLED.includes(s.status) || s.status === 'failed') &&
    usableReports(segments).length > 0
  );
}

/** Builds the final report (map-reduce) and writes/refreshes the DRAFT minutes. Throws minutes_locked if approved. */
export async function buildFinalAndDraft(meetingId: string, now: number = Date.now()) {
  const meeting = await meetingsRepo.getById(meetingId);
  if (!meeting) throw new Error('meeting_not_found');
  const existing = await minutesRepo.getByMeeting(meetingId);
  if (existing && existing.status !== 'draft') throw new Error('minutes_locked');
  const [segments, participants] = await Promise.all([
    segmentsRepo.listByMeeting(meetingId),
    participantsRepo.listByMeeting(meetingId),
  ]);
  const ts = meeting.scheduled_at ?? meeting.created_at;
  const reports = usableReports(segments);
  const builder = new FinalReportBuilder(
    meeting.engine === 'gemini' ? getGeminiSummarizer() : undefined,
  );
  const report: FinalReport | null = reports.length ? await builder.build(reports) : null;
  const doc = buildMinutesDoc(
    {
      title: meeting.title,
      type: meeting.type,
      whenText: `${formatDateInput(ts)} ${formatTimeInput(ts)}`,
      placeText: t.minutes.placeLabels[meeting.location_mode],
      project: meeting.project,
      agenda: meeting.agenda,
      participants: participants.map((p) => p.name),
    },
    report,
  );
  const content = serializeContent({ v: 1, doc, report });
  return existing
    ? minutesRepo.saveContent(existing.id, content, now)
    : minutesRepo.createDraft(meeting.org_id, meetingId, content, now);
}

export async function saveDoc(row: MinutesRow, doc: MinutesDoc): Promise<MinutesRow> {
  const cur = parseContent(row.content);
  const next: MinutesContent = { v: 1, doc, report: cur?.report ?? null };
  return minutesRepo.saveContent(row.id, serializeContent(next));
}

/** Creates action rows from the final report; returns how many were added. */
export async function addReportActions(meetingId: string, report: FinalReport): Promise<number> {
  const meeting = await meetingsRepo.getById(meetingId);
  if (!meeting) throw new Error('meeting_not_found');
  const [participants, existing] = await Promise.all([
    participantsRepo.listByMeeting(meetingId),
    actionsRepo.list({ orgId: meeting.org_id, meetingId }),
  ]);
  const plan = planActions(
    report.actions,
    participants.map((p) => ({ name: p.name, userId: p.user_id })),
    existing.map((a) => a.title),
  );
  for (const a of plan) {
    await actionsRepo.create({
      orgId: meeting.org_id,
      meetingId,
      title: a.title,
      ownerId: a.ownerId,
      due: a.due,
    });
  }
  return plan.length;
}
