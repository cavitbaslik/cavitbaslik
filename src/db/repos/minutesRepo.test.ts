import { setDb } from '../client';
import type { SqlDriver } from '../driver';
import { runMigrations } from '../migrate';
import { createMemoryDriver } from '../testing/nodeSqliteDriver';
import { minutesRepo, nextMinutesStatus } from './minutesRepo';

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

describe('nextMinutesStatus', () => {
  it('allows only draft->approved->distributed', () => {
    expect(nextMinutesStatus('draft', 'approve')).toBe('approved');
    expect(nextMinutesStatus('approved', 'approve')).toBeNull();
    expect(nextMinutesStatus('draft', 'distribute')).toBeNull();
    expect(nextMinutesStatus('approved', 'distribute')).toBe('distributed');
    expect(nextMinutesStatus('distributed', 'distribute')).toBe('distributed');
  });
});

describe('minutesRepo', () => {
  it('edits drafts, approves, then locks', async () => {
    const m = await minutesRepo.createDraft('o1', 'm1', '{"a":1}');
    expect((await minutesRepo.saveContent(m.id, '{"a":2}')).version).toBe(2);
    const a = await minutesRepo.approve(m.id, 'u1', 123);
    expect(a).toMatchObject({ status: 'approved', approved_by: 'u1', approved_at: 123 });
    await expect(minutesRepo.saveContent(m.id, 'x')).rejects.toThrow('minutes_locked');
    await expect(minutesRepo.approve(m.id, 'u2')).rejects.toThrow('minutes_invalid_transition');
    expect((await minutesRepo.markDistributed(m.id)).status).toBe('distributed');
    expect((await minutesRepo.getByMeeting('m1'))?.content).toBe('{"a":2}');
  });
  it('cannot distribute a draft', async () => {
    const m = await minutesRepo.createDraft('o1', 'm1', '{}');
    await expect(minutesRepo.markDistributed(m.id)).rejects.toThrow('minutes_invalid_transition');
  });
});
