import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useEffect, useRef } from 'react';

import { minutesRepo, type MeetingRow, type MinutesRow, type SegmentRow } from '@/db';
import { getSegmentQueue } from '@/features/recording/services';

import { addReportActions, buildFinalAndDraft, readyForFinal, saveDoc } from './service';
import type { MinutesDoc } from './templates';
import type { FinalReport } from '@/ai/summarize/FinalReportBuilder';

export const minutesKey = (meetingId: string) => ['minutes', meetingId] as const;

export const useMinutes = (meetingId: string) =>
  useQuery({
    queryKey: minutesKey(meetingId),
    queryFn: () => minutesRepo.getByMeeting(meetingId),
  });

function useInvalidate(meetingId: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: minutesKey(meetingId) });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

export function useBuildFinal(meetingId: string) {
  const done = useInvalidate(meetingId);
  return useMutation({ mutationFn: () => buildFinalAndDraft(meetingId), onSuccess: done });
}

export function useSaveMinutes(meetingId: string) {
  const done = useInvalidate(meetingId);
  return useMutation({
    mutationFn: (a: { row: MinutesRow; doc: MinutesDoc }) => saveDoc(a.row, a.doc),
    onSuccess: done,
  });
}

export function useApproveMinutes(meetingId: string) {
  const done = useInvalidate(meetingId);
  return useMutation({
    mutationFn: (a: { id: string; userId: string }) => minutesRepo.approve(a.id, a.userId),
    onSuccess: done,
  });
}

export function useDistributeMinutes(meetingId: string) {
  const done = useInvalidate(meetingId);
  return useMutation({
    mutationFn: (id: string) => minutesRepo.markDistributed(id),
    onSuccess: done,
  });
}

export function useAddActions(meetingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (report: FinalReport) => addReportActions(meetingId, report),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['actions'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

const RETRY_MS = 30_000;

/** Segments waiting on Gemini (no key / offline / quota) are retried automatically while the screen is open. */
export function usePendingRetry(segments: SegmentRow[]) {
  const waiting = segments.some((s) => s.status === 'summarizing' && !!s.error);
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => void getSegmentQueue().resume(), RETRY_MS);
    return () => clearInterval(id);
  }, [waiting]);
}

/** When every slice is summarized and no minutes exist yet, builds the final report + draft once. */
export function useAutoFinal(
  meeting: MeetingRow | null | undefined,
  segments: SegmentRow[],
  loaded: boolean,
  hasMinutes: boolean,
) {
  const build = useBuildFinal(meeting?.id ?? '');
  const tried = useRef(false);
  const ready =
    !!meeting && meeting.engine === 'gemini' && loaded && !hasMinutes && readyForFinal(segments);
  useEffect(() => {
    if (!ready || tried.current) return;
    tried.current = true;
    build.mutate();
  }, [ready, build]);
}
