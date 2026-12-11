import { type ReactNode, useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';

import { TabHeader } from '@/features/shell';
import { t } from '@/i18n';
import { useNow } from '@/lib/useNow';
import type { MeetingRow, MeetingScope } from '@/db';
import { go } from '@/lib/nav';
import { useDebounced } from '@/lib/useDebounced';
import { Chip } from '@/ui/Chip';
import { EmptyState, ErrorState } from '@/ui/EmptyState';
import { Fab, Screen } from '@/ui/Screen';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

import { filterByDay, markedDays, shiftMonth } from './calendar';
import { useCalendarMeetings, useMeetingList, useTeams } from './hooks';
import { MeetingCard } from './MeetingCard';
import { MiniCalendar } from './MiniCalendar';
import { MEETING_TYPES } from './types';

const SCOPES: MeetingScope[] = ['upcoming', 'all', 'past'];

export function MeetingsScreen() {
  const th = useTheme();
  const now = useNow();
  const [scope, setScope] = useState<MeetingScope>('upcoming');
  const [search, setSearch] = useState('');
  const [teamId, setTeamId] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [cursor, setCursor] = useState(() => ({
    year: new Date(now).getFullYear(),
    month: new Date(now).getMonth(),
  }));
  const [day, setDay] = useState<string | null>(null);
  const debounced = useDebounced(search);

  const list = useMeetingList({
    scope,
    search: debounced,
    teamId: teamId ?? undefined,
    type: type ?? undefined,
  });
  const calendar = useCalendarMeetings();
  const teams = useTeams();

  const teamNames = useMemo(
    () => new Map((teams.data ?? []).map((x) => [x.id, x.name])),
    [teams.data],
  );
  const marked = useMemo(
    () => markedDays((calendar.data ?? []).map((m) => m.scheduled_at ?? m.created_at)),
    [calendar.data],
  );
  const rows = useMemo(
    () => filterByDay(list.data ?? [], (m: MeetingRow) => m.scheduled_at ?? m.created_at, day),
    [list.data, day],
  );

  const filtering = !!(debounced.trim() || teamId || type || day);
  const emptyMessage = day
    ? t.meetings.noDay
    : filtering
      ? t.meetings.noResults
      : scope === 'upcoming'
        ? t.meetings.emptyUpcoming
        : t.meetings.emptyTitle;

  const header = (
    <View style={{ gap: th.space.md, paddingBottom: th.space.md }}>
      <ChipRow>
        {SCOPES.map((s) => (
          <Chip
            key={s}
            label={t.meetings.scopes[s]}
            selected={scope === s}
            onPress={() => setScope(s)}
          />
        ))}
      </ChipRow>
      <TextField
        label={t.meetings.search}
        value={search}
        onChangeText={setSearch}
        placeholder={t.meetings.search}
        returnKeyType="search"
        autoCorrect={false}
      />
      {(teams.data?.length ?? 0) > 0 ? (
        <ChipRow>
          <Chip label={t.meetings.allTeams} selected={!teamId} onPress={() => setTeamId(null)} />
          {teams.data!.map((x) => (
            <Chip
              key={x.id}
              label={x.name}
              selected={teamId === x.id}
              onPress={() => setTeamId(teamId === x.id ? null : x.id)}
            />
          ))}
        </ChipRow>
      ) : null}
      <ChipRow>
        <Chip label={t.meetings.allTypes} selected={!type} onPress={() => setType(null)} />
        {MEETING_TYPES.map((id) => (
          <Chip
            key={id}
            label={t.meetingTypes[id]}
            selected={type === id}
            onPress={() => setType(type === id ? null : id)}
          />
        ))}
      </ChipRow>
      <MiniCalendar
        year={cursor.year}
        month={cursor.month}
        marked={marked}
        selectedKey={day}
        now={now}
        onPrev={() => setCursor((c) => shiftMonth(c.year, c.month, -1))}
        onNext={() => setCursor((c) => shiftMonth(c.year, c.month, 1))}
        onSelect={(k) => setDay((d) => (d === k ? null : k))}
      />
      {day ? <Chip label={t.meetings.clearDay} tone="accent" onPress={() => setDay(null)} /> : null}
    </View>
  );

  return (
    <Screen header={<TabHeader title={t.tabs.meetings} />}>
      {list.isError ? (
        <ErrorState
          message={t.meetings.loadError}
          retryLabel={t.common.retry}
          onRetry={() => void list.refetch()}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View style={{ height: th.space.sm }} />}
          contentContainerStyle={{ padding: th.layout.screenPadding, paddingBottom: 96 }}
          renderItem={({ item }) => (
            <MeetingCard
              meeting={item}
              now={now}
              teamName={item.team_id ? teamNames.get(item.team_id) : null}
              onPress={() => go(`/meeting/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            list.isLoading ? undefined : (
              <EmptyState
                message={emptyMessage}
                actionLabel={filtering ? undefined : t.meetings.newMeeting}
                onAction={() => go('/meeting/new')}
              />
            )
          }
          initialNumToRender={10}
          windowSize={7}
        />
      )}
      <Fab label={t.meetings.newMeeting} onPress={() => go('/meeting/new')} />
    </Screen>
  );
}

function ChipRow({ children }: { children: ReactNode }) {
  const th = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: th.space.sm, paddingVertical: 4 }}
    >
      {children}
    </ScrollView>
  );
}
