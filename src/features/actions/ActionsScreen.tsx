import { useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';

import { TabHeader } from '@/features/shell';
import { t } from '@/i18n';
import { useNow } from '@/lib/useNow';
import type { ActionRow as Row } from '@/db';
import { Chip } from '@/ui/Chip';
import { EmptyState, ErrorState } from '@/ui/EmptyState';
import { Fab, Screen } from '@/ui/Screen';
import { useTheme } from '@/ui/theme';

import { ActionRow } from './ActionRow';
import { ActionSheet } from './ActionSheet';
import { useActionList, useCreateAction, useUpdateAction, type ActionsTab } from './hooks';
import { toggleStatus } from './logic';
import { NewActionModal } from './NewActionModal';

const TABS: ActionsTab[] = ['mine', 'due_soon', 'overdue', 'done'];
const EMPTY: Record<ActionsTab, string> = {
  mine: t.actions.emptyMine,
  due_soon: t.actions.emptyDueSoon,
  overdue: t.actions.emptyOverdue,
  done: t.actions.emptyDone,
};

export function ActionsScreen() {
  const th = useTheme();
  const now = useNow();
  const [tab, setTab] = useState<ActionsTab>('mine');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const list = useActionList(tab);
  const overdue = useActionList('overdue');
  const update = useUpdateAction();
  const create = useCreateAction();

  const selected: Row | null = list.data?.find((a) => a.id === selectedId) ?? null;
  const overdueCount = overdue.data?.length ?? 0;

  return (
    <Screen header={<TabHeader title={t.tabs.actions} />}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{
          gap: th.space.sm,
          paddingHorizontal: th.layout.screenPadding,
          paddingVertical: th.space.sm,
        }}
      >
        {TABS.map((k) => (
          <Chip
            key={k}
            label={
              k === 'overdue' && overdueCount > 0
                ? `${t.actions.views[k]} (${overdueCount})`
                : t.actions.views[k]
            }
            selected={tab === k}
            tone={k === 'overdue' ? 'danger' : 'neutral'}
            onPress={() => setTab(k)}
          />
        ))}
      </ScrollView>
      {list.isError ? (
        <ErrorState
          message={t.actions.loadError}
          retryLabel={t.common.retry}
          onRetry={() => void list.refetch()}
        />
      ) : (
        <FlatList
          data={list.data ?? []}
          keyExtractor={(a) => a.id}
          contentContainerStyle={{ padding: th.layout.screenPadding, paddingBottom: 96 }}
          ItemSeparatorComponent={() => <View style={{ height: th.space.sm }} />}
          renderItem={({ item }) => (
            <ActionRow
              action={item}
              now={now}
              onToggle={() =>
                update.mutate({ id: item.id, patch: { status: toggleStatus(item.status) } })
              }
              onPress={() => setSelectedId(item.id)}
            />
          )}
          ListEmptyComponent={
            list.isLoading ? undefined : (
              <EmptyState
                message={EMPTY[tab]}
                actionLabel={tab === 'mine' ? t.actions.newAction : undefined}
                onAction={() => setCreating(true)}
              />
            )
          }
        />
      )}
      <Fab label={t.actions.newAction} onPress={() => setCreating(true)} />
      <ActionSheet
        action={selected}
        onClose={() => setSelectedId(null)}
        onPatch={(id, patch) => update.mutate({ id, patch })}
      />
      <NewActionModal
        visible={creating}
        busy={create.isPending}
        error={create.isError ? t.actions.saveError : undefined}
        onClose={() => setCreating(false)}
        onSubmit={(title, due) =>
          create.mutate({ title, due }, { onSuccess: () => setCreating(false) })
        }
      />
    </Screen>
  );
}
