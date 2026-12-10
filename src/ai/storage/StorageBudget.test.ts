import { StorageBudget, type StorageFs, type StorageSources } from './StorageBudget';

const MB = 1024 ** 2;
const GB = 1024 ** 3;

function make(opts: {
  sizes: Record<string, number>;
  free?: number;
  db?: number;
  audio?: { segmentId: string; path: string; createdAt: number; processed: boolean }[];
  models?: { id: string; path: string; inUse: boolean }[];
}) {
  const fs: StorageFs = {
    freeBytes: async () => opts.free ?? 10 * GB,
    fileSize: async (p) => opts.sizes[p] ?? null,
    dbBytes: async () => opts.db ?? 0,
  };
  const sources: StorageSources = {
    listAudio: async () => opts.audio ?? [],
    listModels: async () => opts.models ?? [],
  };
  return new StorageBudget(fs, sources);
}

describe('StorageBudget', () => {
  it('sums db + audio + models and ignores missing files', async () => {
    const b = make({
      db: 5 * MB,
      sizes: { a1: 10 * MB, m1: 100 * MB },
      audio: [
        { segmentId: 's1', path: 'a1', createdAt: 1, processed: true },
        { segmentId: 's2', path: 'gone', createdAt: 2, processed: true },
      ],
      models: [{ id: 'm1', path: 'm1', inUse: true }],
    });
    const u = await b.usage();
    expect(u).toMatchObject({
      dbBytes: 5 * MB,
      audioBytes: 10 * MB,
      modelBytes: 100 * MB,
      totalBytes: 115 * MB,
      limitBytes: 2 * GB,
    });
  });

  it('blocks recording under 500 MB free', async () => {
    expect((await make({ sizes: {}, free: 499 * MB }).canStartRecording()).reason).toBe(
      'low_free_space',
    );
    expect((await make({ sizes: {}, free: 500 * MB }).canStartRecording()).ok).toBe(true);
  });

  it('blocks recording at the 2 GB budget', async () => {
    const b = make({ sizes: { m: 2 * GB }, models: [{ id: 'm', path: 'm', inUse: true }] });
    expect((await b.canStartRecording()).reason).toBe('budget_exceeded');
  });

  it('suggests processed audio (oldest first) before unused models; never unprocessed audio or in-use models', async () => {
    const b = make({
      sizes: {
        new: 5 * MB,
        old: 5 * MB,
        raw: 5 * MB,
        big: 1 * GB,
        small: 100 * MB,
        active: 900 * MB,
      },
      audio: [
        { segmentId: 'new', path: 'new', createdAt: 20, processed: true },
        { segmentId: 'old', path: 'old', createdAt: 10, processed: true },
        { segmentId: 'raw', path: 'raw', createdAt: 5, processed: false },
      ],
      models: [
        { id: 'small', path: 'small', inUse: false },
        { id: 'big', path: 'big', inUse: false },
        { id: 'active', path: 'active', inUse: true },
      ],
    });
    const all = await b.suggestCleanup(0 + 1 * GB + 1); // force going past audio
    expect(all.map((s) => s.id)).toEqual(['old', 'new', 'big']);
    expect(all.some((s) => s.id === 'raw' || s.id === 'active')).toBe(false);
    const few = await b.suggestCleanup(1);
    expect(few.map((s) => s.id)).toEqual(['old']);
  });

  it('lists all eligible items when under the limit and no target is given', async () => {
    const b = make({
      sizes: { a: MB, m: MB },
      audio: [{ segmentId: 'a', path: 'a', createdAt: 1, processed: true }],
      models: [{ id: 'm', path: 'm', inUse: false }],
    });
    expect((await b.suggestCleanup()).map((s) => s.kind)).toEqual(['audio', 'model']);
  });
});
