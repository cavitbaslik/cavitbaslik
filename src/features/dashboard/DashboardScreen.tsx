import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { t } from '@/i18n';
import { useNow } from '@/lib/useNow';
import { ActionRow, toggleStatus, useActionList, useUpdateAction } from '@/features/actions';
import { useSession } from '@/features/auth';
import { MeetingCard, MiniCalendar, useCalendarMeetings } from '@/features/meetings';
import { markedDays } from '@/features/meetings/calendar';
import { go } from '@/lib/nav';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { ErrorState } from '@/ui/EmptyState';
import { HeaderButton, Screen } from '@/ui/Screen';
import { StatTile } from '@/ui/StatTile';
import { useTheme } from '@/ui/theme';

import { useDashboardStats, useMeetingPreview, useNextMeeting } from './hooks';

export function DashboardScreen() {
  const th = useTheme();
  const { user } = useSession();
  const now = useNow();
  const [mScope, setMScope] = useState<'upcoming' | 'past'>('upcoming');
  const [aTab, setATab] = useState<'mine' | 'due_soon'>('mine');
  const stats = useDashboardStats();
  const next = useNextMeeting();
  const meetings = useMeetingPreview(mScope);
  const actions = useActionList(aTab, 3);
  const calendar = useCalendarMeetings();
  const update = useUpdateAction();

  const marked = useMemo(
    () => markedDays((calendar.data ?? []).map((m) => m.scheduled_at ?? m.created_at)),
    [calendar.data],
  );
  const d = new Date(now);
  const s = stats.data;
  const refreshing = stats.isRefetching || next.isRefetching;
  const refresh = () => {
    void stats.refetch();
    void next.refetch();
    void meetings.refetch();
    void actions.refetch();
    void calendar.refetch();
  };

  const h = (text: string, onMore?: () => void) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text accessibilityRole="header" style={[th.typography.heading, { color: th.colors.text }]}>
        {text}
      </Text>
      {onMore ? <Button label={t.common.seeAll} variant="ghost" onPress={onMore} /> : null}
    </View>
  );
  const muted = (text: string) => (
    <Text style={[th.typography.body, { color: th.colors.textMuted }]}>{text}</Text>
  );

  return (
    <Screen
      title={t.app.name}
      right={<HeaderButton glyph="⋯" label={t.settings.moreTitle} onPress={() => go('/more')} />}
    >
      {stats.isError ? (
        <ErrorState message={t.dashboard.loadError} retryLabel={t.common.retry} onRetry={refresh} />
      ) : (
        <ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
          contentContainerStyle={{
            padding: th.layout.screenPadding,
            gap: th.space.lg,
            paddingBottom: th.space.xxl,
          }}
        >
          {user ? (
            <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
              {t.dashboard.greeting(user.name)}
            </Text>
          ) : null}

          {next.data ? (
            <View style={{ gap: th.space.sm }}>
              {h(t.dashboard.next)}
              <MeetingCard
                meeting={next.data}
                now={now}
                highlight
                onPress={() => go(`/meeting/${next.data!.id}`)}
              />
            </View>
          ) : next.isSuccess ? (
            <Card tone="accent">
              <View style={{ gap: th.space.md }}>
                <Text style={[th.typography.heading, { color: th.colors.text }]}>
                  {t.dashboard.nextEmpty}
                </Text>
                <Button label={t.dashboard.plan} onPress={() => go('/meeting/new')} />
              </View>
            </Card>
          ) : null}

          <View style={{ gap: th.space.md }}>
            <View style={{ flexDirection: 'row', gap: th.space.md }}>
              <StatTile
                value={s?.monthMeetings ?? null}
                label={t.dashboard.stats.month}
                onPress={() => go('/meetings')}
              />
              <StatTile value={s?.transcriptReady ?? null} label={t.dashboard.stats.transcript} />
            </View>
            <View style={{ flexDirection: 'row', gap: th.space.md }}>
              <StatTile
                value={s?.openActions ?? null}
                label={t.dashboard.stats.actions}
                note={
                  s && s.overdueActions > 0
                    ? t.dashboard.stats.overdueNote(s.overdueActions)
                    : undefined
                }
                tone={s && s.overdueActions > 0 ? 'danger' : 'default'}
                onPress={() => go('/actions')}
              />
              <StatTile value={s?.pendingApproval ?? null} label={t.dashboard.stats.pending} />
            </View>
          </View>

          <View style={{ gap: th.space.sm }}>
            {h(t.dashboard.waiting)}
            {s && s.pendingApproval > 0 ? (
              <Card tone="warning">
                <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
                  {t.dashboard.waitingCount(s.pendingApproval)}
                </Text>
              </Card>
            ) : (
              muted(t.dashboard.waitingEmpty)
            )}
          </View>

          <View style={{ gap: th.space.sm }}>
            {h(t.dashboard.myMeetings, () => go('/meetings'))}
            <View style={{ flexDirection: 'row', gap: th.space.sm }}>
              <Chip
                label={t.meetings.scopes.upcoming}
                selected={mScope === 'upcoming'}
                onPress={() => setMScope('upcoming')}
              />
              <Chip
                label={t.meetings.scopes.past}
                selected={mScope === 'past'}
                onPress={() => setMScope('past')}
              />
            </View>
            {(meetings.data ?? []).length === 0
              ? muted(mScope === 'upcoming' ? t.meetings.emptyUpcoming : t.meetings.emptyTitle)
              : meetings.data!.map((m) => (
                  <MeetingCard
                    key={m.id}
                    meeting={m}
                    now={now}
                    onPress={() => go(`/meeting/${m.id}`)}
                  />
                ))}
          </View>

          <View style={{ gap: th.space.sm }}>
            {h(t.dashboard.myActions, () => go('/actions'))}
            <View style={{ flexDirection: 'row', gap: th.space.sm }}>
              <Chip
                label={t.actions.views.mine}
                selected={aTab === 'mine'}
                onPress={() => setATab('mine')}
              />
              <Chip
                label={t.actions.views.due_soon}
                selected={aTab === 'due_soon'}
                onPress={() => setATab('due_soon')}
              />
            </View>
            {(actions.data ?? []).length === 0
              ? muted(aTab === 'mine' ? t.actions.emptyMine : t.actions.emptyDueSoon)
              : actions.data!.map((a) => (
                  <ActionRow
                    key={a.id}
                    action={a}
                    now={now}
                    onToggle={() =>
                      update.mutate({ id: a.id, patch: { status: toggleStatus(a.status) } })
                    }
                    onPress={() => go('/actions')}
                  />
                ))}
          </View>

          <View style={{ gap: th.space.sm }}>
            {h(t.dashboard.calendar)}
            <MiniCalendar year={d.getFullYear()} month={d.getMonth()} marked={marked} now={now} />
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}
