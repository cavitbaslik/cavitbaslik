import { useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';

import { useCreateTeam, useDeleteTeam, useRenameTeam, useTeams } from '@/features/meetings';
import { NameModal } from '@/features/meetings/NameModal';
import { checkTeamName } from '@/features/meetings/quick';
import { t } from '@/i18n';
import { goBack } from '@/lib/nav';
import type { TeamRow } from '@/db';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { useTheme } from '@/ui/theme';

/** Teams list: create, rename, delete. Invite codes arrive in Phase 4 (placeholder only). */
export function TeamsScreen() {
  const th = useTheme();
  const teams = useTeams();
  const create = useCreateTeam();
  const rename = useRenameTeam();
  const remove = useDeleteTeam();
  const [modal, setModal] = useState<{ team: TeamRow | null } | null>(null);

  const names = (teams.data ?? []).map((x) => x.name);
  const submit = async (raw: string) => {
    const r = checkTeamName(raw, names, modal?.team?.name);
    if (!r.ok) return t.meetings.errors[r.error];
    if (modal?.team) await rename.mutateAsync({ id: modal.team.id, name: r.name });
    else await create.mutateAsync(r.name);
    setModal(null);
    return null;
  };

  const confirmDelete = (team: TeamRow) =>
    Alert.alert(t.teams.deleteTitle, t.teams.deleteMessage, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.common.delete, style: 'destructive', onPress: () => remove.mutate(team.id) },
    ]);

  return (
    <Screen title={t.teams.title} onBack={goBack} backLabel={t.common.close}>
      <FlatList
        data={teams.data ?? []}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: th.layout.screenPadding, gap: th.space.sm }}
        ListHeaderComponent={
          <View style={{ paddingBottom: th.space.md }}>
            <Button label={`+ ${t.teams.newTeam}`} onPress={() => setModal({ team: null })} />
          </View>
        }
        ListEmptyComponent={teams.isLoading ? undefined : <EmptyState message={t.teams.empty} />}
        renderItem={({ item }) => (
          <Card>
            <View style={{ gap: th.space.sm }}>
              <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>{item.name}</Text>
              <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
                {t.teams.inviteSoon}
              </Text>
              <View style={{ flexDirection: 'row', gap: th.space.sm }}>
                <Button
                  variant="secondary"
                  label={t.teams.rename}
                  onPress={() => setModal({ team: item })}
                />
                <Button
                  variant="danger"
                  label={t.common.delete}
                  onPress={() => confirmDelete(item)}
                />
              </View>
            </View>
          </Card>
        )}
      />
      <NameModal
        visible={modal !== null}
        title={modal?.team ? t.teams.renameTitle : t.teams.newTeamTitle}
        initial={modal?.team?.name ?? ''}
        confirmLabel={modal?.team ? t.common.save : t.common.add}
        onSubmit={submit}
        onClose={() => setModal(null)}
      />
    </Screen>
  );
}
