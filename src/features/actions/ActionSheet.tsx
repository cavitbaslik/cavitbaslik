import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import type { ActionRow, ActionPatch, ActionStatus } from '@/db';
import { dueShortcuts, formatDateInput, parseDateInput, combineDateTime } from '@/lib/datetime';
import { go } from '@/lib/nav';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

type Props = {
  action: ActionRow | null;
  onClose: () => void;
  onPatch: (id: string, patch: ActionPatch) => void;
};

const STATUSES: ActionStatus[] = ['open', 'in_progress', 'done'];

/** Bottom sheet: change status, assign a due date, jump to the meeting. */
export function ActionSheet({ action, onClose, onPatch }: Props) {
  const th = useTheme();
  const [dueText, setDueText] = useState('');
  const [dueError, setDueError] = useState<string | undefined>();

  if (!action) return null;
  const setDue = (ts: number | null) => {
    onPatch(action.id, { due: ts });
    setDueError(undefined);
    setDueText('');
  };
  const applyTyped = () => {
    const day = parseDateInput(dueText);
    if (day === null) return setDueError(t.actions.dueInvalid);
    setDue(combineDateTime(day, 17 * 60));
  };

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable
        accessibilityLabel={t.common.close}
        onPress={onClose}
        style={{ flex: 1, backgroundColor: th.colors.overlay, justifyContent: 'flex-end' }}
      >
        <Pressable
          onPress={() => undefined}
          style={{
            backgroundColor: th.colors.surface,
            borderTopLeftRadius: th.radius.xl,
            borderTopRightRadius: th.radius.xl,
            padding: th.layout.screenPadding,
            gap: th.space.lg,
          }}
        >
          <Text style={[th.typography.heading, { color: th.colors.text }]}>{action.title}</Text>
          <View style={{ gap: th.space.sm }}>
            <Text style={[th.typography.label, { color: th.colors.text }]}>
              {t.actions.sheetStatus}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.space.sm }}>
              {STATUSES.map((s) => (
                <Chip
                  key={s}
                  label={t.actions.statuses[s]}
                  selected={action.status === s}
                  onPress={() => onPatch(action.id, { status: s })}
                />
              ))}
            </View>
          </View>
          <View style={{ gap: th.space.sm }}>
            <Text style={[th.typography.label, { color: th.colors.text }]}>
              {t.actions.sheetDue}
              {action.due ? `: ${formatDateInput(action.due)}` : ''}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.space.sm }}>
              <Chip label={t.common.today} onPress={() => setDue(dueShortcuts(Date.now()).today)} />
              <Chip
                label={t.common.tomorrow}
                onPress={() => setDue(dueShortcuts(Date.now()).tomorrow)}
              />
              <Chip
                label={t.date.shortcutNextWeek}
                onPress={() => setDue(dueShortcuts(Date.now()).nextWeek)}
              />
              {action.due ? (
                <Chip label={t.actions.clearDue} tone="danger" onPress={() => setDue(null)} />
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: th.space.sm, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label={t.actions.dueLabel}
                  value={dueText}
                  onChangeText={setDueText}
                  keyboardType="numbers-and-punctuation"
                  error={dueError}
                />
              </View>
              <Button label={t.common.save} variant="secondary" onPress={applyTyped} />
            </View>
          </View>
          {action.meeting_id ? (
            <Button
              variant="secondary"
              label={t.actions.goToMeeting}
              onPress={() => {
                onClose();
                go(`/meeting/${action.meeting_id}`);
              }}
            />
          ) : null}
          <Button variant="ghost" label={t.common.close} onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
