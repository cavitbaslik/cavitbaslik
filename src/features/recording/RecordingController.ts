import { create } from 'zustand';

import { meetingsRepo } from '@/db';
import { logError } from '@/lib/errorLog';

import type { FinishSummary } from './savedSummary';
import { persistMark, registerClosedSegment } from './registerSegment';
import { getSegmentQueue, getStorageBudget } from './services';
import { normalizeLevel, pushLevel } from './level';
import { createSegmentRecorder } from './expoBackend';
import { buildTimeline, type TimelineItem } from './timeline';
import type {
  CanStartResult,
  ClosedSegment,
  RecorderSnapshot,
  SegmentClosedHandler,
} from './types';

export interface RecordingMark {
  id: number;
  atMs: number;
  kind: 'note' | 'bookmark';
  text: string;
}

let failedSegments = 0;

/** Persists the closed segment (status 'queued') and hands it to the processing queue. */
export const handleSegmentClosed: SegmentClosedHandler = async (segment) => {
  useRecordingStore.getState().addClosed(segment);
  // Audio that is still outside the recordings folder (move failed) counts as a warning.
  if (!segment.path.includes('/recordings/')) failedSegments++;
  try {
    await registerClosedSegment(segment, (id) => getSegmentQueue().enqueue(id));
  } catch (e) {
    failedSegments++;
    logError('recording.persistSegment', e);
  }
};

interface RecordingState {
  snapshot: RecorderSnapshot;
  closed: ClosedSegment[];
  levels: number[];
  marks: RecordingMark[];
  addClosed: (s: ClosedSegment) => void;
}

const idle: RecorderSnapshot = { state: 'idle', meetingId: null, idx: 0, elapsedMs: 0 };

export const useRecordingStore = create<RecordingState>((set) => ({
  snapshot: idle,
  closed: [],
  levels: [],
  marks: [],
  addClosed: (s) => set((st) => ({ closed: [...st.closed.filter((c) => c.idx !== s.idx), s] })),
}));

export const selectTimeline = (st: Pick<RecordingState, 'snapshot' | 'closed'>): TimelineItem[] => {
  const cur =
    st.snapshot.state === 'idle'
      ? null
      : { idx: st.snapshot.idx, startMs: st.closed.reduce((a, c) => a + c.durationMs, 0) };
  return buildTimeline(st.closed, cur);
};

let recorder: ReturnType<typeof createSegmentRecorder> | null = null;
let markId = 0;

function get() {
  recorder ??= createSegmentRecorder(handleSegmentClosed, (snapshot) =>
    useRecordingStore.setState((st) => ({
      snapshot,
      levels:
        snapshot.state === 'recording'
          ? pushLevel(st.levels, normalizeLevel(snapshot.levelDb))
          : st.levels,
    })),
  );
  return recorder;
}

export const recordingController = {
  /** Recovers crash leftovers and registers them in the DB; call once at app start. Returns how many were recovered. */
  recoverOrphans(): number {
    const found = get().recoverOrphans();
    for (const s of found)
      void Promise.resolve(handleSegmentClosed(s)).catch((e) => logError('recording.recovered', e));
    return found.length;
  },

  /** Never throws: every step is guarded and failures are logged and returned as reason 'error'. */
  async start(meetingId: string): Promise<CanStartResult> {
    const fail = (step: string, e: unknown): CanStartResult => {
      logError(`recording.start/${step}`, e);
      return { ok: false, reason: 'error' };
    };
    failedSegments = 0;
    useRecordingStore.setState({ closed: [], levels: [], marks: [] });
    try {
      // Before the first segment, rescue any leftovers so they are not overwritten.
      recordingController.recoverOrphans();
    } catch (e) {
      logError('recording.start/recoverOrphans', e); // not fatal
    }
    try {
      const budget = await getStorageBudget()
        .canStartRecording()
        .catch(() => ({ ok: true as const }));
      if (!budget.ok) return { ok: false, reason: 'storage', message: budget.message };
    } catch (e) {
      logError('recording.start/storageBudget', e); // not fatal: the platform check runs next
    }
    let r: CanStartResult;
    try {
      r = await get().start(meetingId);
    } catch (e) {
      return fail('recorder', e);
    }
    if (r.ok) {
      try {
        await meetingsRepo.update(meetingId, { status: 'recording' });
      } catch (e) {
        logError('recording.start/meetingStatus', e); // recording itself is running
      }
    }
    return r;
  },

  pause: () => get().pause(),
  resume: () => get().resume(),

  /** Stops, closes the last segment and moves the meeting to 'processing'. */
  async finish(): Promise<FinishSummary> {
    const meetingId = get().getSnapshot().meetingId;
    const totalMs = await get().stop();
    if (meetingId) {
      await meetingsRepo
        .update(meetingId, { status: 'processing' })
        .catch((e) => logError('recording.finish/status', e));
    }
    const closed = useRecordingStore.getState().closed;
    useRecordingStore.setState({ snapshot: idle, levels: [] });
    return {
      segments: closed.length,
      totalMs,
      bytes: closed.reduce((a, c) => a + c.bytes, 0),
      failed: failedSegments,
    };
  },

  addNote(text: string) {
    const t = text.trim();
    if (t) addMark('note', t);
  },
  addBookmark(label: string) {
    addMark('bookmark', label);
  },
};

function addMark(kind: RecordingMark['kind'], text: string) {
  const atMs = get().getSnapshot().elapsedMs;
  const meetingId = get().getSnapshot().meetingId;
  if (meetingId) {
    void persistMark(meetingId, { kind, text, atMs }).catch((e) =>
      logError('recording.persistMark', e),
    );
  }
  useRecordingStore.setState((st) => ({
    marks: [...st.marks, { id: ++markId, atMs, kind, text }],
  }));
}
