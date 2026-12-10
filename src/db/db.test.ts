import { setDb } from './client';
import type { SqlDriver } from './driver';
import { getUserVersion, runMigrations, validateMigrations } from './migrate';
import { MIGRATIONS } from './schema';
import { actionsRepo } from './repos/actionsRepo';
import { meetingsRepo, toFtsQuery } from './repos/meetingsRepo';
import { participantsRepo } from './repos/participantsRepo';
import { teamsRepo } from './repos/teamsRepo';
import { getDashboardStats } from './stats';
import { createMemoryDriver } from './testing/nodeSqliteDriver';

const ORG = 'org1';
const H = 3_600_000;
const DAY = 24 * H;
const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime();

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

const outbox = () =>
  db.all<{ entity: string; op: string; entity_id: string; payload: string; org_id: string }>(
    'SELECT * FROM outbox ORDER BY rowid',
  );

describe('migrations', () => {
  it('applies in order and sets user_version', async () => {
    const fresh = createMemoryDriver();
    expect(await getUserVersion(fresh)).toBe(0);
    expect(await runMigrations(fresh)).toEqual(MIGRATIONS.map((m) => m.version));
    expect(await getUserVersion(fresh)).toBe(MIGRATIONS.length);
    expect(await runMigrations(fresh)).toEqual([]);
    await fresh.close();
  });

  it('applies only pending migrations, forward-only', async () => {
    const fresh = createMemoryDriver();
    const m1 = MIGRATIONS[0];
    const m2 = { version: 2, name: 'add_x', statements: ['ALTER TABLE teams ADD COLUMN x TEXT'] };
    await runMigrations(fresh, [m1]);
    expect(await runMigrations(fresh, [m1, m2])).toEqual([2]);
    expect(await getUserVersion(fresh)).toBe(2);
    await expect(runMigrations(fresh, [m1])).rejects.toThrow(/newer/);
    await fresh.close();
  });

  it('rolls back a failing migration', async () => {
    const fresh = createMemoryDriver();
    const bad = { version: 1, name: 'bad', statements: ['CREATE TABLE a (id TEXT)', 'NOT SQL'] };
    await expect(runMigrations(fresh, [bad])).rejects.toThrow();
    expect(await getUserVersion(fresh)).toBe(0);
    expect(await fresh.get("SELECT name FROM sqlite_master WHERE name = 'a'")).toBeNull();
    await fresh.close();
  });

  it('rejects non-consecutive versions', () => {
    expect(() => validateMigrations([{ version: 2, name: 'x', statements: [] }])).toThrow();
  });

  it('creates all required tables with base columns', async () => {
    const tables = [
      'users',
      'orgs',
      'teams',
      'team_members',
      'meetings',
      'participants',
      'notes',
      'actions',
      'minutes',
      'recording_segments',
      'outbox',
      'transcript_segments',
    ];
    for (const t of tables) {
      const cols = (await db.all<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name);
      for (const c of ['id', 'org_id', 'created_at', 'updated_at', 'deleted_at'])
        expect(cols).toContain(c);
    }
  });
});

describe('meetingsRepo filtering', () => {
  beforeEach(async () => {
    const t = await teamsRepo.create({ orgId: ORG, name: 'Arge' });
    await meetingsRepo.create(
      { orgId: ORG, title: 'Gelecek Scrum', type: 'scrum', scheduledAt: NOW + DAY, teamId: t.id },
      NOW,
    );
    await meetingsRepo.create(
      {
        orgId: ORG,
        title: 'Yarın Satış',
        type: 'sales',
        scheduledAt: NOW + 2 * DAY,
        project: 'Atlas',
      },
      NOW,
    );
    await meetingsRepo.create(
      {
        orgId: ORG,
        title: 'Geçen hafta',
        type: 'scrum',
        scheduledAt: NOW - 7 * DAY,
        status: 'done',
        teamId: t.id,
      },
      NOW,
    );
    await meetingsRepo.create(
      { orgId: ORG, title: 'Devam eden', scheduledAt: NOW - H, status: 'recording' },
      NOW,
    );
    await meetingsRepo.create({ orgId: 'other', title: 'Başka org', scheduledAt: NOW + DAY }, NOW);
  });
  const titles = async (f: Parameters<typeof meetingsRepo.list>[0]) =>
    (await meetingsRepo.list({ now: NOW, ...f })).map((m) => m.title);

  it('upcoming/past/all with ordering and org isolation', async () => {
    expect(await titles({ orgId: ORG, scope: 'upcoming' })).toEqual([
      'Gelecek Scrum',
      'Yarın Satış',
    ]);
    expect(await titles({ orgId: ORG, scope: 'past' })).toEqual(['Devam eden', 'Geçen hafta']);
    expect(await titles({ orgId: ORG })).toHaveLength(4);
  });

  it('filters by team and type', async () => {
    const t = (await teamsRepo.list(ORG))[0];
    expect(await titles({ orgId: ORG, teamId: t.id })).toEqual(['Gelecek Scrum', 'Geçen hafta']);
    expect(await titles({ orgId: ORG, type: 'sales' })).toEqual(['Yarın Satış']);
    expect(await titles({ orgId: ORG, type: 'scrum', scope: 'upcoming' })).toEqual([
      'Gelecek Scrum',
    ]);
  });

  it('searches title, project, escapes LIKE wildcards, and transcript FTS', async () => {
    expect(await titles({ orgId: ORG, search: 'satış' })).toEqual(['Yarın Satış']);
    expect(await titles({ orgId: ORG, search: 'atlas' })).toEqual(['Yarın Satış']);
    expect(await titles({ orgId: ORG, search: '%' })).toEqual([]);
    const m = (await meetingsRepo.list({ orgId: ORG, search: 'Devam' }))[0];
    await db.run(
      "INSERT INTO transcript_segments (id, org_id, meeting_id, text) VALUES ('s1', ?, ?, 'bütçe artışı onaylandı')",
      [ORG, m.id],
    );
    expect(await titles({ orgId: ORG, search: 'bütçe' })).toEqual(['Devam eden']);
    expect(await titles({ orgId: ORG, search: '"bütçe' })).toEqual(['Devam eden']);
  });

  it('paginates and hides soft-deleted', async () => {
    expect(await titles({ orgId: ORG, limit: 2 })).toHaveLength(2);
    const [first] = await meetingsRepo.list({ orgId: ORG, now: NOW });
    await meetingsRepo.softDelete(first.id, NOW);
    expect(await meetingsRepo.getById(first.id)).toBeNull();
    expect(await titles({ orgId: ORG })).toHaveLength(3);
  });

  it('toFtsQuery sanitizes input', () => {
    expect(toFtsQuery('a"b -c')).toBe('"a"* "b"* "c"*');
    expect(toFtsQuery('***')).toBeNull();
  });
});

describe('outbox', () => {
  it('records insert/update/delete in the same transaction as the write', async () => {
    const m = await meetingsRepo.create({ orgId: ORG, title: 'T' }, 1000);
    await meetingsRepo.update(m.id, { title: 'T2', status: 'recording' }, 2000);
    await meetingsRepo.softDelete(m.id, 3000);
    const rows = await outbox();
    expect(rows.map((r) => r.op)).toEqual(['insert', 'update', 'delete']);
    expect(
      rows.every((r) => r.entity === 'meetings' && r.entity_id === m.id && r.org_id === ORG),
    ).toBe(true);
    expect(JSON.parse(rows[1].payload)).toEqual({
      id: m.id,
      title: 'T2',
      status: 'recording',
      updated_at: 2000,
    });
    expect(JSON.parse(rows[2].payload)).toEqual({ id: m.id, deleted_at: 3000, updated_at: 3000 });
    expect((await db.get<{ status: string }>('SELECT status FROM outbox LIMIT 1'))?.status).toBe(
      'pending',
    );
  });

  it('rolls back the row if the outbox write fails (atomicity)', async () => {
    await db.exec('DROP TABLE outbox');
    await expect(meetingsRepo.create({ orgId: ORG, title: 'X' })).rejects.toThrow();
    expect((await db.get<{ c: number }>('SELECT COUNT(*) c FROM meetings'))?.c).toBe(0);
  });

  it('update of a missing row throws and writes nothing', async () => {
    await expect(meetingsRepo.update('nope', { title: 'x' })).rejects.toThrow(/not found/);
    expect(await outbox()).toHaveLength(0);
  });

  it('covers teams, members, participants, actions', async () => {
    const t = await teamsRepo.create({ orgId: ORG, name: 'Satış' });
    await teamsRepo.addMember({ orgId: ORG, teamId: t.id, userId: 'u1' });
    await teamsRepo.addMember({ orgId: ORG, teamId: t.id, userId: 'u1' }); // duplicate: no-op
    expect(await teamsRepo.listMembers(t.id)).toHaveLength(1);
    const m = await meetingsRepo.create({ orgId: ORG, title: 'M' });
    await participantsRepo.createMany(ORG, m.id, [{ name: 'Ali' }, { name: 'Ayşe', userId: 'u1' }]);
    await actionsRepo.create({ orgId: ORG, title: 'A', meetingId: m.id });
    await teamsRepo.softDelete(t.id);
    const entities = (await outbox()).map((r) => `${r.entity}:${r.op}`);
    expect(entities).toEqual([
      'teams:insert',
      'team_members:insert',
      'meetings:insert',
      'participants:insert',
      'participants:insert',
      'actions:insert',
      'team_members:delete',
      'teams:delete',
    ]);
    expect(await teamsRepo.listMembers(t.id)).toHaveLength(0);
    expect(await teamsRepo.list(ORG)).toHaveLength(0);
  });
});

describe('actionsRepo views', () => {
  it('filters open / overdue / due_soon / done and orders by due', async () => {
    const mk = (
      title: string,
      due: number | null,
      status: 'open' | 'done' = 'open',
      ownerId = 'u1',
    ) => actionsRepo.create({ orgId: ORG, title, due, status, ownerId }, NOW);
    await mk('geç', NOW - DAY);
    await mk('yakın', NOW + DAY);
    await mk('uzak', NOW + 10 * DAY);
    await mk('tarihsiz', null);
    await mk('bitti', NOW - DAY, 'done');
    await mk('başkası', NOW - DAY, 'open', 'u2');
    const t = async (view: 'open' | 'overdue' | 'due_soon' | 'done') =>
      (await actionsRepo.list({ orgId: ORG, ownerId: 'u1', view, now: NOW })).map((a) => a.title);
    expect(await t('open')).toEqual(['geç', 'yakın', 'uzak', 'tarihsiz']);
    expect(await t('overdue')).toEqual(['geç']);
    expect(await t('due_soon')).toEqual(['yakın']);
    expect(await t('done')).toEqual(['bitti']);
  });
});

describe('getDashboardStats', () => {
  it('computes the four counters in the user scope', async () => {
    const own = await meetingsRepo.create(
      { orgId: ORG, title: 'o1', ownerId: 'u1', scheduledAt: NOW + DAY, status: 'done' },
      NOW,
    );
    await meetingsRepo.create(
      { orgId: ORG, title: 'o2', ownerId: 'u1', scheduledAt: NOW - 2 * DAY, status: 'ready' },
      NOW,
    );
    await meetingsRepo.create(
      { orgId: ORG, title: 'old', ownerId: 'u1', scheduledAt: NOW - 60 * DAY, status: 'done' },
      NOW,
    );
    const part = await meetingsRepo.create(
      { orgId: ORG, title: 'guest', ownerId: 'u9', scheduledAt: NOW },
      NOW,
    );
    await participantsRepo.create(ORG, part.id, { name: 'Ben', userId: 'u1' });
    await meetingsRepo.create(
      { orgId: ORG, title: 'foreign', ownerId: 'u9', scheduledAt: NOW },
      NOW,
    );
    const gone = await meetingsRepo.create(
      { orgId: ORG, title: 'gone', ownerId: 'u1', scheduledAt: NOW },
      NOW,
    );
    await meetingsRepo.softDelete(gone.id, NOW);

    await actionsRepo.create({ orgId: ORG, title: 'a', ownerId: 'u1', due: NOW - DAY }, NOW);
    await actionsRepo.create(
      { orgId: ORG, title: 'b', ownerId: 'u1', due: NOW + DAY, status: 'in_progress' },
      NOW,
    );
    await actionsRepo.create(
      { orgId: ORG, title: 'c', ownerId: 'u1', status: 'done', due: NOW - DAY },
      NOW,
    );
    await actionsRepo.create({ orgId: ORG, title: 'd', ownerId: 'u2', due: NOW - DAY }, NOW);

    await db.run(
      "INSERT INTO minutes (id, org_id, created_at, updated_at, meeting_id, status) VALUES ('mi1', ?, 1, 1, ?, 'draft'), ('mi2', ?, 1, 1, ?, 'approved')",
      [ORG, own.id, ORG, own.id],
    );

    expect(await getDashboardStats('u1', NOW)).toEqual({
      monthMeetings: 3, // o1, o2, guest
      transcriptReady: 3, // o1, o2, old
      openActions: 2,
      overdueActions: 1,
      pendingApproval: 1,
    });
    expect(await getDashboardStats('nobody', NOW)).toEqual({
      monthMeetings: 0,
      transcriptReady: 0,
      openActions: 0,
      overdueActions: 0,
      pendingApproval: 0,
    });
  });
});
