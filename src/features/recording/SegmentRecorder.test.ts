import { SegmentRecorder } from './SegmentRecorder';
import type {
  AudioRecorderLike,
  ClosedSegment,
  FsEntry,
  RecorderBackend,
  RecordingFs,
} from './types';

class FakeRecorder implements AudioRecorderLike {
  ms = 0;
  running = false;
  stopped = false;
  constructor(
    readonly name: string,
    private readonly files: Map<string, number>,
  ) {}
  async prepare() {}
  start() {
    this.running = true;
    this.files.set(this.path(), 0);
  }
  pause() {
    this.running = false;
  }
  async stop() {
    this.running = false;
    this.stopped = true;
    this.files.set(this.path(), Math.round(this.ms * 4)); // 32 kbps
    return { uri: this.path() };
  }
  getDurationMs() {
    return this.ms;
  }
  getLevelDb() {
    return -20;
  }
  path() {
    return `/inprog/${this.name}.aac`;
  }
}

function setup(segmentMs = 10000) {
  const files = new Map<string, number>();
  const recorders: FakeRecorder[] = [];
  const backend: RecorderBackend = {
    extension: '.aac',
    bitRate: 32000,
    create: (n) => {
      const r = new FakeRecorder(n, files);
      recorders.push(r);
      return r;
    },
    setBackground: jest.fn(async () => undefined),
  };
  const fs: RecordingFs = {
    ensureDir: () => undefined,
    exists: (p) => files.has(p),
    move: (a, b) => {
      if (files.has(b)) throw new Error('Destination already exists');
      files.set(b, files.get(a) ?? 0);
      files.delete(a);
    },
    sizeOf: (p) => files.get(p) ?? 0,
    remove: (p) => void files.delete(p),
    list: (dir): FsEntry[] =>
      [...files.entries()]
        .filter(([p]) => p.startsWith(`${dir}/`))
        .map(([p, size]) => ({ name: p.slice(dir.length + 1), path: p, size })),
  };
  const closed: (ClosedSegment & { meetingId: string })[] = [];
  const canStart = jest.fn(async () => ({ ok: true }) as const);
  const rec = new SegmentRecorder({
    backend,
    fs,
    recordingsRoot: '/rec',
    inProgressDir: '/inprog',
    onSegmentClosed: (s) => void closed.push(s),
    canStart,
    segmentMs,
    tickMs: 100,
  });
  return { rec, files, recorders, closed, canStart, backend };
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

describe('SegmentRecorder', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('refuses to start when canStart fails', async () => {
    const s = setup();
    s.canStart.mockResolvedValueOnce({ ok: false, reason: 'permission' } as never);
    expect(await s.rec.start('m1')).toEqual({ ok: false, reason: 'permission' });
    expect(s.rec.getSnapshot().state).toBe('idle');
    expect(s.recorders).toHaveLength(0);
  });

  it('rotates segments at the boundary and reports closed ones', async () => {
    const s = setup(10000);
    await s.rec.start('m1');
    s.recorders[0].ms = 7000;
    jest.advanceTimersByTime(100);
    await flush();
    expect(s.recorders).toHaveLength(2); // next prepared ahead of time
    s.recorders[0].ms = 10000;
    jest.advanceTimersByTime(100);
    await flush();
    expect(s.recorders[0].stopped).toBe(true);
    expect(s.recorders[1].running).toBe(true);
    expect(s.closed).toHaveLength(1);
    expect(s.closed[0]).toMatchObject({
      meetingId: 'm1',
      idx: 0,
      startMs: 0,
      durationMs: 10000,
      path: '/rec/m1/seg-0000.aac',
      bytes: 40000,
    });
    expect(s.rec.getSnapshot().idx).toBe(1);

    s.recorders[1].ms = 4000;
    const total = await s.rec.stop();
    expect(total).toBe(14000);
    expect(s.closed[1]).toMatchObject({ idx: 1, startMs: 10000, durationMs: 4000 });
    expect(s.rec.getSnapshot().state).toBe('idle');
    expect(s.backend.setBackground).toHaveBeenLastCalledWith(false);
  });

  it('does not rotate while paused and resumes', async () => {
    const s = setup(10000);
    await s.rec.start('m1');
    s.recorders[0].ms = 9000;
    s.rec.pause();
    s.recorders[0].ms = 10000;
    jest.advanceTimersByTime(300);
    await flush();
    expect(s.closed).toHaveLength(0);
    expect(s.rec.getSnapshot().state).toBe('paused');
    s.rec.resume();
    expect(s.recorders[0].running).toBe(true);
    await s.rec.stop();
  });

  it('discards empty/tiny final segments', async () => {
    const s = setup();
    await s.rec.start('m1');
    s.recorders[0].ms = 100;
    await s.rec.stop();
    expect(s.closed).toHaveLength(0);
    expect(s.files.size).toBe(0);
  });

  it('recovers orphaned files after a crash and drops empty ones', () => {
    const s = setup();
    s.files.set('/inprog/rec-m9_2.aac', 8000);
    s.files.set('/inprog/rec-m9_3.aac', 0);
    s.files.set('/inprog/unrelated.txt', 5);
    const res = s.rec.recoverOrphans();
    expect(res).toEqual([
      {
        meetingId: 'm9',
        idx: 2,
        startMs: 20000,
        durationMs: 2000,
        path: '/rec/m9/seg-0002.aac',
        bytes: 8000,
      },
    ]);
    expect(s.files.has('/rec/m9/seg-0002.aac')).toBe(true);
    expect(s.files.has('/inprog/rec-m9_3.aac')).toBe(false);
    expect(s.files.has('/inprog/unrelated.txt')).toBe(true);
  });
});

describe('SegmentRecorder move safety', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('moves to a suffixed name when the destination already exists (no overwrite, no throw)', async () => {
    const s = setup();
    s.files.set('/rec/m1/seg-0000.aac', 1234); // leftover from an earlier attempt
    await s.rec.start('m1');
    s.recorders[0].ms = 5000;
    await s.rec.stop();
    expect(s.files.get('/rec/m1/seg-0000.aac')).toBe(1234);
    expect(s.files.get('/rec/m1/seg-0000-1.aac')).toBe(20000);
    expect(s.closed).toHaveLength(1);
    expect(s.closed[0].path).toBe('/rec/m1/seg-0000-1.aac');
  });

  it('recoverOrphans never touches the active recording files', async () => {
    const s = setup();
    await s.rec.start('m1');
    s.files.set('/inprog/rec-m1_0.aac', 9000);
    expect(s.rec.recoverOrphans()).toEqual([]);
    expect(s.files.has('/inprog/rec-m1_0.aac')).toBe(true);
    s.recorders[0].ms = 5000;
    await s.rec.stop();
  });

  it('stop during a rotation closes each segment exactly once', async () => {
    const s = setup(10000);
    await s.rec.start('m1');
    s.recorders[0].ms = 7000;
    jest.advanceTimersByTime(100);
    await flush();
    s.recorders[0].ms = 10000;
    jest.advanceTimersByTime(100); // rotation begins
    const stopping = s.rec.stop();
    s.recorders[1].ms = 3000;
    await stopping;
    expect(s.closed.map((c) => c.idx)).toEqual([0, 1]);
    expect(new Set(s.closed.map((c) => c.path)).size).toBe(2);
  });
});
