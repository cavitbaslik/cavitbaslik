import { createExpoDriver } from './expoDriver';
import { Mutex, isBusyError, retryBusy } from './mutex';

/** Fake expo-sqlite: any overlapping write (main connection vs exclusive txn) fails like SQLITE_BUSY. */
function fakeDb(opts: { failFirstRuns?: number } = {}) {
  let active = 0;
  let maxActive = 0;
  let failures = opts.failFirstRuns ?? 0;
  const work = async () => {
    if (failures > 0) {
      failures--;
      throw new Error('Error code 5: database is locked');
    }
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 5));
    const overlapped = active > 1;
    active--;
    if (overlapped) throw new Error('Error code 5: database is locked');
  };
  const conn = {
    execAsync: async () => work(),
    runAsync: async () => {
      await work();
      return { changes: 1 };
    },
    getAllAsync: async () => [],
    getFirstAsync: async () => null,
    closeAsync: async () => undefined,
  };
  return {
    db: {
      ...conn,
      withExclusiveTransactionAsync: async (fn: (t: typeof conn) => Promise<void>) => fn(conn),
    },
    stats: () => ({ maxActive }),
  };
}

describe('Mutex', () => {
  it('runs tasks in order and survives a failing task', async () => {
    const m = new Mutex();
    const order: number[] = [];
    const a = m.run(async () => {
      await new Promise((r) => setTimeout(r, 10));
      order.push(1);
      throw new Error('x');
    });
    const b = m.run(async () => void order.push(2));
    await expect(a).rejects.toThrow('x');
    await b;
    expect(order).toEqual([1, 2]);
  });
  it('detects busy errors', () => {
    expect(isBusyError(new Error('Error code 5: database is locked'))).toBe(true);
    expect(isBusyError(new Error('no such table'))).toBe(false);
  });
});

describe('createExpoDriver', () => {
  it('serialises concurrent writes and transactions (no "database is locked")', async () => {
    const { db, stats } = fakeDb();
    const d = createExpoDriver(db);
    const all = [];
    for (let i = 0; i < 5; i++) {
      all.push(d.run('INSERT 1'));
      all.push(d.transaction(async (tx) => void (await tx.run('INSERT 2'))));
      all.push(d.exec('UPDATE 3'));
    }
    await expect(Promise.all(all)).resolves.toBeDefined();
    expect(stats().maxActive).toBe(1);
  });

  it('retries a transient SQLITE_BUSY', async () => {
    const { db } = fakeDb({ failFirstRuns: 2 });
    const d = createExpoDriver(db);
    await expect(d.run('INSERT 1')).resolves.toEqual({ changes: 1 });
  });

  it('gives up on non-busy errors immediately', async () => {
    let calls = 0;
    await expect(
      retryBusy(async () => {
        calls++;
        throw new Error('syntax error');
      }),
    ).rejects.toThrow('syntax');
    expect(calls).toBe(1);
  });
});
