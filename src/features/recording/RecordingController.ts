import { create } from 'zustand';

import { meetingsRepo } from '@/db';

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

/**
 * Temporary sink for closed segments.
 * TODO(db-wiring): replace the console call with segmentsRepo.create/update
 * (status 'queued', audio_path, duration_ms, bytes) once DB/AI pipeline is connected.
 */
export const handleSegmentClosed: SegmentClosedHandler = (segment) => {
  console.log('[recording] segment closed', segment);
  useRecordingStore.getState().addClosed(segment);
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

export const selectTimeline = (st: RecordingState): TimelineItem[] => {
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
  /** Recovers crash leftovers; call once at app start. Returns how many segments were recovered. */
  recoverOrphans(): number {
    const found = get().recoverOrphans();
    for (const s of found) void handleSegmentClosed(s);
    return found.length;
  },

  async start(meetingId: string): Promise<CanStartResult> {
    useRecordingStore.setState({ closed: [], levels: [], marks: [] });
    // Before the first segment, rescue any leftovers so they are not overwritten.
    recordingController.recoverOrphans();
    const r = await get().start(meetingId);
    if (r.ok) await meetingsRepo.update(meetingId, { status: 'recording' });
    return r;
  },

  pause: () => get().pause(),
  resume: () => get().resume(),

  /** Stops, closes the last segment and moves the meeting to 'processing'. */
  async finish(): Promise<void> {
    const meetingId = get().getSnapshot().meetingId;
    await get().stop();
    if (meetingId) await meetingsRepo.update(meetingId, { status: 'processing' });
    useRecordingStore.setState({ snapshot: idle, levels: [] });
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
  // TODO(db-wiring): persist as notes (meeting_id, at_ms, text) via the notes repo.
  const atMs = get().getSnapshot().elapsedMs;
  useRecordingStore.setState((st) => ({
    marks: [...st.marks, { id: ++markId, atMs, kind, text }],
  }));
}
