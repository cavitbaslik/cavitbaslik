import { actionsRepo, getDashboardStats, meetingsRepo, runMigrations, setDb } from '@/db';
import type { SqlDriver } from '@/db';
import { createMemoryDriver } from '@/db/testing/nodeSqliteDriver';

import { seedDemoData } from './seedDemoData';

const NOW = new Date(2026, 11, 10, 12).getTime();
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

it('seeds meetings and actions visible through the repositories', async () => {
  expect(await seedDemoData('o', 'u', NOW)).toBe(5);
  const upcoming = await meetingsRepo.list({ orgId: 'o', scope: 'upcoming', now: NOW });
  expect(upcoming.map((m) => m.title)).toEqual([
    'Scrum Daily',
    'Müşteri sunumu hazırlığı',
    'Yönetim kurulu',
  ]);
  const overdue = await actionsRepo.list({ orgId: 'o', ownerId: 'u', view: 'overdue', now: NOW });
  expect(overdue).toHaveLength(1);
  const stats = await getDashboardStats('u', NOW);
  expect(stats.openActions).toBe(4);
  expect(stats.overdueActions).toBe(1);
});
