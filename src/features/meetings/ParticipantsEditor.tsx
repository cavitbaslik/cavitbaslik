import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

import { validateParticipant, type ParticipantDraft } from './form';

type Props = { value: ParticipantDraft[]; onChange: (v: ParticipantDraft[]) => void };

export function ParticipantsEditor({ value, onChange }: Props) {
  const th = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();

  const add = () => {
    const draft = { name, email };
    const err = validateParticipant(draft);
    if (err) return setError(t.meetings.errors[err]);
    onChange([...value, { name: name.trim(), email: email.trim() }]);
    setName('');
    setEmail('');
    setError(undefined);
  };

  return (
    <View style={{ gap: th.space.sm }}>
      <Text style={[th.typography.label, { color: th.colors.text }]}>
        {t.meetings.form.participants}
      </Text>
      {value.map((p, i) => (
        <View
          key={p.id ?? `${p.name}-${i}`}
          style={{ flexDirection: 'row', alignItems: 'center', minHeight: th.touch.min }}
        >
          <View style={{ flex: 1 }}>
            <Text style={[th.typography.body, { color: th.colors.text }]}>{p.name}</Text>
            {p.email ? (
              <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>{p.email}</Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t.meetings.form.removeParticipant}: ${p.name}`}
            onPress={() => onChange(value.filter((_, j) => j !== i))}
            style={{
              width: th.touch.min,
              height: th.touch.min,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={[th.typography.title, { color: th.colors.danger }]}>×</Text>
          </Pressable>
        </View>
      ))}
      <TextField
        label={t.meetings.form.participantName}
        value={name}
        onChangeText={setName}
        error={error === t.meetings.errors.participantName ? error : undefined}
      />
      <TextField
        label={t.meetings.form.participantEmail}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        error={error === t.meetings.errors.participantEmail ? error : undefined}
      />
      <Button label={t.meetings.form.addParticipant} variant="secondary" onPress={add} />
    </View>
  );
}
