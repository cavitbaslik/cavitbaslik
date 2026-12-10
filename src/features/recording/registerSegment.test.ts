import { setDb } from '@/db/client';
import type { SqlDriver } from '@/db/driver';
import { runMigrations } from '@/db/migrate';
import { meetingsRepo, notesRepo, segmentsRepo } from '@/db';
import { createMemoryDriver } from '@/db/testing/nodeSqliteDriver';

import { persistMark, registerClosedSegment } from './registerSegment';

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

const seg = (meetingId: string, idx = 0) => ({
  meetingId,
  idx,
  startMs: idx * 300000,
  durationMs: 300000,
  path: `/rec/${meetingId}/seg-000${idx}.aac`,
  bytes: 2048,
});

describe('registerClosedSegment', () => {
  it('creates a queued row with audio info and enqueues it once', async () => {
    const m = await meetingsRepo.create({ orgId: 'o1', title: 'T' });
    const enqueue = jest.fn(async () => undefined);
    const id = await registerClosedSegment(seg(m.id), enqueue);
    const row = await segmentsRepo.getById(id!);
    expect(row).toMatchObject({
      status: 'queued',
      audio_path: seg(m.id).path,
      duration_ms: 300000,
      bytes: 2048,
      org_id: 'o1',
    });
    expect(enqueue).toHaveBeenCalledWith(id);
    // same segment again: no duplicate row
    expect(await registerClosedSegment(seg(m.id), enqueue)).toBe(id);
    expect(await segmentsRepo.listByMeeting(m.id)).toHaveLength(1);
  });

  it('ignores segments of unknown meetings', async () => {
    const enqueue = jest.fn();
    expect(await registerClosedSegment(seg('nope'), enqueue)).toBeNull();
    expect(enqueue).not.toHaveBeenCalled();
  });
});

describe('persistMark', () => {
  it('stores notes and bookmarks in the notes table', async () => {
    const m = await meetingsRepo.create({ orgId: 'o1', title: 'T' });
    await persistMark(m.id, { kind: 'note', text: 'merhaba', atMs: 1000 });
    await persistMark(m.id, { kind: 'bookmark', text: 'Önemli an', atMs: 2000 });
    const rows = await notesRepo.listByMeeting(m.id);
    expect(rows.map((r) => [r.text, r.at_ms, r.is_bookmark])).toEqual([
      ['merhaba', 1000, 0],
      ['Önemli an', 2000, 1],
    ]);
  });
});
