import { actionsRepo, type MeetingRow, meetingsRepo, participantsRepo, teamsRepo } from '@/db';
import { addDays, combineDateTime, startOfDay } from '@/lib/datetime';

/** Dev-only sample data (offline, local). No-op outside __DEV__. Returns number of meetings created. */
export async function seedDemoData(
  orgId: string,
  userId: string,
  now: number = Date.now(),
): Promise<number> {
  if (!__DEV__) return 0;
  const today = startOfDay(now);
  const at = (days: number, h: number, m = 0) => combineDateTime(addDays(today, days), h * 60 + m);

  const arge = await teamsRepo.create({ orgId, name: 'Arge' }, now);
  const satis = await teamsRepo.create({ orgId, name: 'Satış Ekibi' }, now);

  const plan = [
    {
      title: 'Scrum Daily',
      type: 'scrum_daily',
      team: arge.id,
      at: at(0, 23, 30),
      status: 'planned' as const,
    },
    {
      title: 'Müşteri sunumu hazırlığı',
      type: 'sales',
      team: satis.id,
      at: at(1, 10),
      status: 'planned' as const,
    },
    {
      title: 'Yönetim kurulu',
      type: 'board',
      team: null,
      at: at(5, 14),
      status: 'planned' as const,
    },
    {
      title: 'Sprint planlama',
      type: 'rd_project',
      team: arge.id,
      at: at(-2, 11),
      status: 'ready' as const,
    },
    {
      title: 'Destek haftalık değerlendirme',
      type: 'customer_support',
      team: null,
      at: at(-9, 15),
      status: 'done' as const,
    },
  ];
  const meetings: MeetingRow[] = [];
  for (const p of plan) {
    meetings.push(
      await meetingsRepo.create(
        {
          orgId,
          ownerId: userId,
          title: p.title,
          type: p.type,
          teamId: p.team,
          scheduledAt: p.at,
          status: p.status,
          agenda: 'Açılış\nDurum güncellemeleri\nKararlar',
        },
        now,
      ),
    );
  }
  await participantsRepo.createMany(
    orgId,
    meetings[0].id,
    [
      { name: 'Ayşe Yılmaz', email: 'ayse@example.com' },
      { name: 'Mehmet Kaya', email: 'mehmet@example.com' },
    ],
    now,
  );
  const mk = (
    title: string,
    due: number | null,
    status: 'open' | 'in_progress' | 'done',
    m?: number,
  ) =>
    actionsRepo.create(
      {
        orgId,
        ownerId: userId,
        title,
        due,
        status,
        meetingId: m === undefined ? null : meetings[m].id,
      },
      now,
    );
  await mk('Teklifi müşteriye gönder', at(1, 17), 'open', 1);
  await mk('Test raporunu hazırla', at(-2, 17), 'open', 3);
  await mk('Bütçe sunumunu güncelle', at(2, 17), 'in_progress');
  await mk('Yol haritasını paylaş', at(14, 17), 'open');
  await mk('Sprint notlarını gönder', at(-1, 17), 'done', 3);
  return meetings.length;
}
