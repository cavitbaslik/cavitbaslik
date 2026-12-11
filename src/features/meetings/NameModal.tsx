import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

type Props = {
  visible: boolean;
  title: string;
  initial?: string;
  confirmLabel: string;
  /** Returns an error message to keep the modal open, or null/undefined on success. */
  onSubmit: (name: string) => Promise<string | null | undefined> | string | null | undefined;
  onClose: () => void;
};

/** Small centered sheet asking for a single name (team create / rename). */
export function NameModal(props: Props) {
  // Mount the body only while visible so its state resets on every open.
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      {props.visible ? <NameModalBody {...props} /> : null}
    </Modal>
  );
}

function NameModalBody({ visible, title, initial = '', confirmLabel, onSubmit, onClose }: Props) {
  const th = useTheme();
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const err = await onSubmit(name);
      if (err) setError(err);
    } catch {
      setError(t.teams.saveError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.close}
          onPress={onClose}
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.4)',
            justifyContent: 'center',
            padding: th.layout.screenPadding,
          }}
        >
          <Pressable
            onPress={() => undefined}
            style={{
              backgroundColor: th.colors.surface,
              borderRadius: th.radius.lg,
              padding: th.space.lg,
              gap: th.space.md,
              width: '100%',
              maxWidth: 480,
              alignSelf: 'center',
            }}
          >
            <Text style={[th.typography.heading, { color: th.colors.text }]}>{title}</Text>
            <TextField
              label={t.meetings.form.newTeamName}
              value={name}
              onChangeText={setName}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => void submit()}
              error={error}
            />
            <View style={{ flexDirection: 'row', gap: th.space.sm, justifyContent: 'flex-end' }}>
              <Button label={t.common.cancel} variant="ghost" onPress={onClose} disabled={busy} />
              <Button label={confirmLabel} onPress={() => void submit()} loading={busy} />
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </>
  );
}
