import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { t } from '@/i18n';
import { formatDateInput, formatTimeInput, quickTimes } from '@/lib/datetime';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

import { validateMeetingForm, type MeetingFormErrors, type MeetingFormValues } from './form';
import { DateTimeFields } from './DateTimeFields';
import { useCreateTeam, useTeams } from './hooks';
import { NameModal } from './NameModal';
import { checkTeamName } from './quick';
import { ParticipantsEditor } from './ParticipantsEditor';
import { MEETING_TYPES } from './types';

type Props = {
  initial: MeetingFormValues;
  mode: 'create' | 'edit';
  busy?: boolean;
  error?: string;
  onSubmit: (
    values: MeetingFormValues,
    scheduledAt: number | null,
    next: 'none' | 'record' | 'upload',
  ) => void;
  onCancel: () => void;
};

const PLACES = [
  { value: 'in_person', label: t.meetings.place.in_person },
  { value: 'online', label: t.meetings.place.online },
] as const;
const ENGINES = [
  { value: 'local', label: t.meetings.engines.local },
  { value: 'gemini', label: t.meetings.engines.gemini },
] as const;

export function MeetingForm({ initial, mode, busy, error, onSubmit, onCancel }: Props) {
  const th = useTheme();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<MeetingFormErrors>({});
  const [teamModal, setTeamModal] = useState(false);
  const teams = useTeams();
  const createTeam = useCreateTeam();
  const set = <K extends keyof MeetingFormValues>(k: K, val: MeetingFormValues[K]) =>
    setV((s) => ({ ...s, [k]: val }));

  const applyShortcut = (ts: number) =>
    setV((s) => ({ ...s, date: formatDateInput(ts), time: formatTimeInput(ts) }));

  const submit = (next: 'none' | 'record' | 'upload') => {
    const r = validateMeetingForm(v);
    if (!r.ok) return setErrors(r.errors);
    setErrors({});
    onSubmit(v, r.scheduledAt, next);
  };

  const saveTeam = async (raw: string) => {
    const r = checkTeamName(
      raw,
      (teams.data ?? []).map((x) => x.name),
    );
    if (!r.ok) return t.meetings.errors[r.error];
    const team = await createTeam.mutateAsync(r.name);
    set('teamId', team.id);
    setTeamModal(false);
    return null;
  };

  const section = { gap: th.space.sm };
  const label = [th.typography.label, { color: th.colors.text }];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          padding: th.layout.screenPadding,
          gap: th.space.lg,
          paddingBottom: 160,
        }}
      >
        <TextField
          label={`${t.meetings.form.name} *`}
          value={v.title}
          onChangeText={(x) => set('title', x)}
          placeholder={t.meetings.form.namePlaceholder}
          error={errors.title ? t.meetings.errors[errors.title] : undefined}
        />

        <View style={section}>
          <Text style={label}>{t.meetings.form.type}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.space.sm }}>
            {MEETING_TYPES.map((id) => (
              <Chip
                key={id}
                label={t.meetingTypes[id]}
                selected={v.type === id}
                onPress={() => set('type', id)}
              />
            ))}
          </View>
        </View>

        <View style={section}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.space.sm }}>
            <Chip
              label={t.date.shortcutNow}
              onPress={() => applyShortcut(quickTimes(Date.now()).now)}
            />
            <Chip
              label={t.date.shortcutInOneHour}
              onPress={() => applyShortcut(quickTimes(Date.now()).inOneHour)}
            />
            <Chip
              label={t.date.shortcutTomorrow9}
              onPress={() => applyShortcut(quickTimes(Date.now()).tomorrow9)}
            />
          </View>
          <DateTimeFields
            date={v.date}
            time={v.time}
            error={errors.datetime}
            onChange={(x) => setV((s0) => ({ ...s0, ...x }))}
          />
        </View>

        <View style={section}>
          <Text style={label}>{t.meetings.form.place}</Text>
          <SegmentedControl
            options={PLACES}
            value={v.locationMode}
            onChange={(x) => set('locationMode', x)}
          />
          {v.locationMode === 'online' ? (
            <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
              {t.meetings.form.onlineHint}
            </Text>
          ) : null}
        </View>

        <View style={section}>
          <Text style={label}>{t.meetings.form.team}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.space.sm }}>
            <Chip
              label={t.meetings.form.noTeam}
              selected={!v.teamId}
              onPress={() => set('teamId', null)}
            />
            {(teams.data ?? []).map((x) => (
              <Chip
                key={x.id}
                label={x.name}
                selected={v.teamId === x.id}
                onPress={() => set('teamId', x.id)}
              />
            ))}
            <Chip
              label={t.meetings.form.newTeam}
              tone="accent"
              onPress={() => setTeamModal(true)}
            />
          </View>
        </View>

        <TextField
          label={`${t.meetings.form.project} (${t.common.optional})`}
          value={v.project}
          onChangeText={(x) => set('project', x)}
        />

        <ParticipantsEditor value={v.participants} onChange={(x) => set('participants', x)} />

        <TextField
          label={t.meetings.form.agenda}
          value={v.agenda}
          onChangeText={(x) => set('agenda', x)}
          multiline
        />

        <View style={section}>
          <Text style={label}>{t.meetings.form.engine}</Text>
          <SegmentedControl options={ENGINES} value={v.engine} onChange={(x) => set('engine', x)} />
          <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
            {v.engine === 'local'
              ? t.meetings.form.engineLocalHint
              : t.meetings.form.engineGeminiHint}
          </Text>
        </View>

        {error ? (
          <Text accessibilityRole="alert" style={[th.typography.body, { color: th.colors.danger }]}>
            {error}
          </Text>
        ) : null}
        <View style={{ gap: th.space.sm }}>
          {mode === 'create' ? (
            <>
              <Button
                size="lg"
                fullWidth
                loading={busy}
                label={t.meetings.form.createAndRecord}
                onPress={() => submit('record')}
              />
              <Button
                fullWidth
                variant="secondary"
                disabled={busy}
                label={t.meetings.form.createAndUpload}
                onPress={() => submit('upload')}
              />
              <Button
                fullWidth
                variant="secondary"
                disabled={busy}
                label={t.meetings.form.create}
                onPress={() => submit('none')}
              />
            </>
          ) : (
            <Button
              size="lg"
              fullWidth
              loading={busy}
              label={t.meetings.form.saveChanges}
              onPress={() => submit('none')}
            />
          )}
          <Button
            fullWidth
            variant="ghost"
            disabled={busy}
            label={t.common.cancel}
            onPress={onCancel}
          />
        </View>
      </ScrollView>
      <NameModal
        visible={teamModal}
        title={t.teams.newTeamTitle}
        confirmLabel={t.common.add}
        onSubmit={saveTeam}
        onClose={() => setTeamModal(false)}
      />
    </KeyboardAvoidingView>
  );
}
