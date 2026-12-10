import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import { combineDateTime, parseDateInput } from '@/lib/datetime';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

import { validateActionTitle } from './logic';

type Props = {
  visible: boolean;
  busy?: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (title: string, due: number | null) => void;
};

export function NewActionModal({ visible, busy, error, onClose, onSubmit }: Props) {
  const th = useTheme();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [errs, setErrs] = useState<{ title?: string; due?: string }>({});

  const submit = () => {
    const next: typeof errs = {};
    if (!validateActionTitle(title)) next.title = t.actions.titleRequired;
    let ts: number | null = null;
    if (due.trim()) {
      const day = parseDateInput(due);
      if (day === null) next.due = t.actions.dueInvalid;
      else ts = combineDateTime(day, 17 * 60);
    }
    setErrs(next);
    if (next.title || next.due) return;
    onSubmit(title.trim(), ts);
    setTitle('');
    setDue('');
  };

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <Pressable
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
            gap: th.space.md,
          }}
        >
          <Text style={[th.typography.heading, { color: th.colors.text }]}>
            {t.actions.newAction}
          </Text>
          <TextField
            label={t.actions.newTitle}
            value={title}
            onChangeText={setTitle}
            error={errs.title}
          />
          <TextField
            label={`${t.actions.dueLabel} (${t.common.optional})`}
            value={due}
            onChangeText={setDue}
            keyboardType="numbers-and-punctuation"
            error={errs.due}
          />
          {error ? (
            <Text
              accessibilityRole="alert"
              style={[th.typography.body, { color: th.colors.danger }]}
            >
              {error}
            </Text>
          ) : null}
          <View style={{ gap: th.space.sm }}>
            <Button fullWidth label={t.common.save} loading={busy} onPress={submit} />
            <Button fullWidth variant="ghost" label={t.common.cancel} onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
