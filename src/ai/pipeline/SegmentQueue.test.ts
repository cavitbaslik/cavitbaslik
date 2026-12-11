import { setDb } from '@/db/client';
import type { SqlDriver } from '@/db/driver';
import { runMigrations } from '@/db/migrate';
import { segmentsRepo } from '@/db/repos/segmentsRepo';
import { createMemoryDriver } from '@/db/testing/nodeSqliteDriver';
import { SegmentQueue, canDeleteAudio } from './SegmentQueue';
import type { AudioStore, Summarizer, Transcriber } from './types';

let db: SqlDriver;
beforeEach(async () => {
  db = createMemoryDriver();
  await runMigrations(db);
  setDb(db);
});
afterEach(async () => {
  setDb(null);
  await db.close();
});

function setup(
  over: { transcriber?: Transcriber; summarizer?: Summarizer; audio?: AudioStore } = {},
) {
  const removed: string[] = [];
  const transcriber: Transcriber = over.transcriber ?? {
    transcribe: jest.fn(async () => [{ startMs: 0, endMs: 1000, text: 'merhaba dünya' }]),
  };
  const summarizer: Summarizer = over.summarizer ?? {
    summarize: jest.fn(async () => ({ summary: 'özet', decisions: [], actions: [] })),
  };
  const audio: AudioStore = over.audio ?? {
    remove: jest.fn(async (p: string) => void removed.push(p)),
  };
  const sleeps: number[] = [];
  const queue = new SegmentQueue(transcriber, summarizer, audio, {
    baseDelayMs: 100,
    sleep: async (ms) => void sleeps.push(ms),
  });
  return { queue, removed, sleeps, transcriber, summarizer, audio };
}

const mk = (idx = 0, status: 'recording' | 'queued' = 'recording') =>
  segmentsRepo.create('o1', 'm1', {
    idx,
    startMs: idx * 300000,
    audioPath: `/a/${idx}.m4a`,
    status,
  });

describe('segmentsRepo', () => {
  it('writes outbox rows and lists by meeting in idx order', async () => {
    const b = await mk(1);
    const a = await mk(0);
    await segmentsRepo.setStatus(a.id, 'queued');
    expect((await segmentsRepo.listByMeeting('m1')).map((s) => s.idx)).toEqual([0, 1]);
    expect((await segmentsRepo.getById(b.id))?.status).toBe('recording');
    const ob = await db.all<{ op: string }>(
      "SELECT op FROM outbox WHERE entity='recording_segments'",
    );
    expect(ob.map((o) => o.op)).toEqual(['insert', 'insert', 'update']);
  });

  it('rejects unknown statuses at the DB level', async () => {
    const s = await mk(0);
    await expect(segmentsRepo.update(s.id, { status: 'bogus' as never })).rejects.toThrow();
  });
});

describe('SegmentQueue state machine', () => {
  it('goes queued -> done, commits transcript+report, then deletes audio', async () => {
    const { queue, removed } = setup();
    const s = await mk();
    await queue.enqueue(s.id);
    const done = (await segmentsRepo.getById(s.id))!;
    expect(done.status).toBe('done');
    expect(done.audio_path).toBeNull();
    expect(JSON.parse(done.report_json!)).toMatchObject({ summary: 'özet' });
    expect(removed).toEqual(['/a/0.m4a']);
    const fts = await db.all<{ text: string; start_ms: number }>(
      'SELECT text, start_ms FROM transcript_segments',
    );
    expect(fts).toEqual([{ text: 'merhaba dünya', start_ms: 0 }]);
  });

  it('emits statuses in order', async () => {
    const { queue } = setup();
    const seen: string[] = [];
    queue.onEvent((e) => e.type === 'status' && seen.push(e.status));
    const s = await mk();
    await queue.enqueue(s.id);
    expect(seen).toEqual(['queued', 'transcribing', 'summarizing', 'summarized', 'done']);
  });

  it('NEVER deletes audio when the summarizer fails (no report committed)', async () => {
    const { queue, removed } = setup({
      summarizer: {
        summarize: jest.fn(async () => {
          throw new Error('boom');
        }),
      },
    });
    const s = await mk();
    await queue.enqueue(s.id);
    const row = (await segmentsRepo.getById(s.id))!;
    expect(row.status).toBe('failed');
    expect(row.audio_path).toBe('/a/0.m4a');
    expect(row.transcript_ready).toBe(1); // transcript kept, not re-transcribed on retry
    expect(removed).toEqual([]);
  });

  it('retries with exponential backoff and fails after 3 attempts', async () => {
    const transcribe = jest.fn(async () => {
      throw new Error('whisper crashed');
    });
    const { queue, sleeps, removed } = setup({ transcriber: { transcribe } });
    const s = await mk();
    await queue.enqueue(s.id);
    expect(transcribe).toHaveBeenCalledTimes(3);
    expect(sleeps).toEqual([100, 200]);
    const row = (await segmentsRepo.getById(s.id))!;
    expect(row).toMatchObject({ status: 'failed', attempts: 3, error: 'whisper crashed' });
    expect(removed).toEqual([]);
  });

  it('succeeds on a later attempt', async () => {
    let n = 0;
    const { queue } = setup({
      transcriber: {
        transcribe: async () => {
          if (++n < 3) throw new Error('flaky');
          return [{ startMs: 0, endMs: 1, text: 'x' }];
        },
      },
    });
    const s = await mk();
    await queue.enqueue(s.id);
    expect((await segmentsRepo.getById(s.id))?.status).toBe('done');
  });

  it('rejects a non-object report and does not delete audio', async () => {
    const { queue, removed } = setup({
      summarizer: { summarize: async () => 'not json object' as never },
    });
    const s = await mk();
    await queue.enqueue(s.id);
    expect((await segmentsRepo.getById(s.id))?.status).toBe('failed');
    expect(removed).toEqual([]);
  });

  it('keeps audio (status summarized) if file deletion fails, and cleans up on resume', async () => {
    let fail = true;
    const removed: string[] = [];
    const { queue } = setup({
      audio: {
        remove: async (p) => {
          if (fail) throw new Error('EBUSY');
          removed.push(p);
        },
      },
    });
    const s = await mk();
    await queue.enqueue(s.id);
    let row = (await segmentsRepo.getById(s.id))!;
    expect(row.status).toBe('summarized');
    expect(row.audio_path).toBe('/a/0.m4a');
    fail = false;
    await queue.resume();
    row = (await segmentsRepo.getById(s.id))!;
    expect(row.status).toBe('done');
    expect(removed).toEqual(['/a/0.m4a']);
  });

  it('resume() continues half-finished segments without redoing committed work', async () => {
    const { queue, transcriber, summarizer } = setup();
    // crashed while transcribing
    const a = await mk(0, 'queued');
    await segmentsRepo.setStatus(a.id, 'transcribing');
    // crashed after transcript commit, before report
    const b = await mk(1, 'queued');
    await segmentsRepo.update(b.id, {
      status: 'summarizing',
      transcript_ready: 1,
      transcript_json: JSON.stringify([{ startMs: 0, endMs: 1, text: 'hazır' }]),
    });
    await queue.resume();
    expect((await segmentsRepo.getById(a.id))?.status).toBe('done');
    expect((await segmentsRepo.getById(b.id))?.status).toBe('done');
    expect(transcriber.transcribe).toHaveBeenCalledTimes(1); // only for a
    expect(summarizer.summarize).toHaveBeenCalledTimes(2);
  });

  it('retryFailed requeues with a fresh attempt counter', async () => {
    let ok = false;
    const { queue } = setup({
      transcriber: {
        transcribe: async () => {
          if (!ok) throw new Error('x');
          return [];
        },
      },
    });
    const s = await mk();
    await queue.enqueue(s.id);
    expect((await segmentsRepo.getById(s.id))?.status).toBe('failed');
    ok = true;
    await queue.retryFailed(s.id);
    expect((await segmentsRepo.getById(s.id))?.status).toBe('done');
  });

  it('defers work when canRun() is false and leaves segments queued', async () => {
    const transcribe = jest.fn(async () => []);
    const queue = new SegmentQueue(
      { transcribe },
      { summarize: async () => ({}) },
      { remove: async () => undefined },
      { canRun: async () => false },
    );
    const s = await mk();
    await queue.enqueue(s.id);
    expect(transcribe).not.toHaveBeenCalled();
    expect((await segmentsRepo.getById(s.id))?.status).toBe('queued');
  });
});

describe('deletion safety', () => {
  it('deleteAudioIfSafe refuses without committed transcript+report', async () => {
    const { queue, removed } = setup();
    const s = await mk(0, 'queued');
    expect(await queue.deleteAudioIfSafe(s.id)).toBe(false);
    await segmentsRepo.update(s.id, {
      transcript_ready: 1,
      transcript_json: '[]',
      status: 'summarized',
    });
    expect(await queue.deleteAudioIfSafe(s.id)).toBe(false); // report still missing
    expect(removed).toEqual([]);
    await segmentsRepo.update(s.id, { report_json: '{}' });
    expect(await queue.deleteAudioIfSafe(s.id)).toBe(true);
    expect(removed).toEqual(['/a/0.m4a']);
  });

  it('canDeleteAudio is false for every in-flight status', async () => {
    const s = await mk();
    const base = { ...s, transcript_ready: 1, transcript_json: '[]', report_json: '{}' };
    for (const st of ['recording', 'queued', 'transcribing', 'summarizing', 'failed'] as const) {
      expect(canDeleteAudio({ ...base, status: st })).toBe(false);
    }
    expect(canDeleteAudio({ ...base, status: 'summarized' })).toBe(true);
  });
});

describe('SegmentQueue keepAudio', () => {
  it('keeps the audio file and leaves the segment summarized while keepAudio is on', async () => {
    const remove = jest.fn(async () => undefined);
    let keep = true;
    const queue = new SegmentQueue(
      { transcribe: async () => [{ startMs: 0, endMs: 1, text: 'x' }] },
      { summarize: async () => ({ summary: 's' }) },
      { remove },
      { keepAudio: () => keep, sleep: async () => undefined },
    );
    const s = await mk(0, 'queued');
    await queue.enqueue(s.id);
    const row = await segmentsRepo.getById(s.id);
    expect(row?.status).toBe('summarized');
    expect(row?.audio_path).toBe('/a/0.m4a');
    expect(remove).not.toHaveBeenCalled();
    keep = false;
    await queue.resume();
    expect(remove).toHaveBeenCalledWith('/a/0.m4a');
    expect((await segmentsRepo.getById(s.id))?.status).toBe('done');
  });
});

describe('SegmentQueue deferred errors', () => {
  it('keeps the segment summarizing without counting attempts, then finishes on resume', async () => {
    let blocked = true;
    const summarize = jest.fn(async () => {
      if (blocked) throw Object.assign(new Error('Gemini anahtarı girilmedi'), { deferred: true });
      return { summary: 's', decisions: [], actions: [], notes: [] };
    });
    const { queue } = setup({ summarizer: { summarize } });
    const s = await mk(0, 'queued');
    await queue.enqueue(s.id);
    let row = await segmentsRepo.getById(s.id);
    expect(row?.status).toBe('summarizing');
    expect(row?.attempts).toBe(0);
    expect(row?.error).toBe('Gemini anahtarı girilmedi');
    expect(row?.transcript_ready).toBe(1);
    blocked = false;
    await queue.resume();
    row = await segmentsRepo.getById(s.id);
    expect(row?.status).toBe('done');
    expect(row?.error).toBeNull();
  });
});
