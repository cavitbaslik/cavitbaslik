import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';

import { t } from '@/i18n';
import { formatDuration } from '@/lib/format';
import {
  PlayAllButton,
  SegmentPlayRow,
  useSegmentPlayback,
  type FinishSummary,
} from '@/features/recording';
import { getSegmentQueue } from '@/features/recording/services';
import { canRetry, formatMegabytes } from '@/features/recording/segmentView';
import { MinutesStep, SummaryStep, useAutoFinal, usePendingRetry } from '@/features/minutes';
import { useMinutes } from '@/features/minutes/hooks';
import { useNow } from '@/lib/useNow';
import { formatDayOnly, formatWhen } from '@/lib/datetime';
import { go, goBack } from '@/lib/nav';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState, ErrorState } from '@/ui/EmptyState';
import { HeaderButton, Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { useTheme } from '@/ui/theme';

import { agendaLines } from './form';
import { MeetingOutput } from './MeetingOutput';
import {
  useDeleteMeeting,
  useMeeting,
  useMeetingActions,
  useMeetingNotes,
  useMeetingSegments,
  useParticipants,
  useTeams,
} from './hooks';

type Step = 'record' | 'transcript' | 'summary' | 'minutes';
const STEPS: readonly { value: Step; label: string }[] = [
  { value: 'record', label: t.minutes.steps.record },
  { value: 'transcript', label: t.minutes.steps.transcript },
  { value: 'summary', label: t.minutes.steps.summary },
  { value: 'minutes', label: t.minutes.steps.minutes },
];

export function MeetingDetailScreen({
  id,
  saved = null,
}: {
  id: string;
  saved?: FinishSummary | null;
}) {
  const th = useTheme();
  const now = useNow();
  const meeting = useMeeting(id);
  const participants = useParticipants(id);
  const actions = useMeetingActions(id);
  const segments = useMeetingSegments(id);
  const notes = useMeetingNotes(id);
  const playable = (segments.data ?? []).map((sg) => ({
    id: sg.id,
    audioPath: sg.audio_path,
    durationMs: sg.duration_ms ?? 0,
  }));
  const playback = useSegmentPlayback(playable);
  const teams = useTeams();
  const del = useDeleteMeeting();
  const m = meeting.data;
  const [step, setStep] = useState<Step>('record');
  const minutes = useMinutes(id);
  usePendingRetry(segments.data ?? []);
  useAutoFinal(m, segments.data ?? [], minutes.isSuccess, !!minutes.data);

  const confirmDelete = () =>
    Alert.alert(t.meetings.detail.deleteTitle, t.meetings.detail.deleteMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () => void del.mutateAsync(id).then(goBack),
      },
    ]);

  const body = () => {
    if (meeting.isError)
      return (
        <ErrorState
          message={t.common.error}
          retryLabel={t.common.retry}
          onRetry={() => void meeting.refetch()}
        />
      );
    if (meeting.isLoading)
      return (
        <Text style={[th.typography.body, { padding: th.space.lg, color: th.colors.textMuted }]}>
          {t.common.loading}
        </Text>
      );
    if (!m) return <EmptyState message={t.meetings.detail.notFound} />;
    const team = teams.data?.find((x) => x.id === m.team_id)?.name;
    const agenda = agendaLines(m.agenda);
    const row = (label: string, value: string | null | undefined) =>
      value ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.space.md }}>
          <Text style={[th.typography.body, { color: th.colors.textMuted }]}>{label}</Text>
          <Text
            style={[
              th.typography.bodyStrong,
              { color: th.colors.text, flexShrink: 1, textAlign: 'right' },
            ]}
          >
            {value}
          </Text>
        </View>
      ) : null;
    const h = (text: string) => (
      <Text style={[th.typography.heading, { color: th.colors.text }]}>{text}</Text>
    );
    return (
      <ScrollView contentContainerStyle={{ padding: th.layout.screenPadding, gap: th.space.lg }}>
        <Text style={[th.typography.display, { color: th.colors.text }]}>{m.title}</Text>
        {saved ? (
          <Card>
            <Text
              accessibilityRole="alert"
              style={[th.typography.bodyStrong, { color: th.colors.success }]}
            >
              {t.meetings.detail.savedSummary(
                saved.segments,
                formatDuration(saved.totalMs),
                formatMegabytes(saved.bytes),
              )}
            </Text>
            {saved.failed > 0 ? (
              <Text style={[th.typography.body, { color: th.colors.danger }]}>
                {t.meetings.detail.savedWarning(saved.failed)}
              </Text>
            ) : null}
          </Card>
        ) : null}
        <SegmentedControl options={STEPS} value={step} onChange={setStep} />
        {step === 'record' ? (
          <>
            <Card>
              <View style={{ gap: th.space.sm }}>
                {row(
                  t.meetings.form.type,
                  (t.meetingTypes as Record<string, string>)[m.type] ?? m.type,
                )}
                {row(t.meetings.form.date, formatWhen(m.scheduled_at ?? m.created_at, now))}
                {row(t.meetings.form.place, t.meetings.place[m.location_mode])}
                {row(t.meetings.form.team, team)}
                {row(t.meetings.form.project, m.project)}
                {row(t.meetings.form.engine, t.meetings.engines[m.engine])}
                {row('', t.meetings.statuses[m.status])}
              </View>
            </Card>
            <Button
              size="lg"
              fullWidth
              label={t.meetings.detail.startRecording}
              onPress={() => go(`/record?meetingId=${m.id}`)}
            />
            <View style={{ gap: th.space.sm }}>
              {h(t.meetings.form.participants)}
              {(participants.data ?? []).length === 0 ? (
                <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
                  {t.meetings.detail.participantsEmpty}
                </Text>
              ) : (
                participants.data!.map((p) => (
                  <Text key={p.id} style={[th.typography.body, { color: th.colors.text }]}>
                    {p.name}
                    {p.email ? ` · ${p.email}` : ''}
                  </Text>
                ))
              )}
            </View>
            <View style={{ gap: th.space.sm }}>
              {h(t.meetings.form.agenda)}
              {agenda.length === 0 ? (
                <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
                  {t.meetings.detail.agendaEmpty}
                </Text>
              ) : (
                agenda.map((l, i) => (
                  <Text key={`${i}-${l}`} style={[th.typography.body, { color: th.colors.text }]}>
                    {i + 1}. {l}
                  </Text>
                ))
              )}
            </View>
            <View style={{ gap: th.space.sm }}>
              {h(t.meetings.detail.segments)}
              {(segments.data ?? []).length === 0 ? (
                <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
                  {t.meetings.detail.segmentsEmpty}
                </Text>
              ) : (
                <>
                  <PlayAllButton ctl={playback} />
                  {playback.error?.id === '' ? (
                    <Text style={[th.typography.caption, { color: th.colors.danger }]}>
                      {playback.error.message}
                    </Text>
                  ) : null}
                </>
              )}
              {(segments.data ?? []).map((sg, i) => (
                <Card key={sg.id}>
                  <View style={{ gap: th.space.xs }}>
                    <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
                      {t.meetings.detail.segmentLabel} {sg.idx + 1} ·{' '}
                      {formatDuration(sg.duration_ms ?? 0)} · {formatMegabytes(sg.bytes)}
                    </Text>
                    <Text
                      style={[
                        th.typography.caption,
                        { color: sg.status === 'failed' ? th.colors.danger : th.colors.textMuted },
                      ]}
                    >
                      {t.meetings.detail.segmentStatus[sg.status]}
                    </Text>
                    <SegmentPlayRow seg={playable[i]} ctl={playback} />
                    {sg.error ? (
                      <Text style={[th.typography.caption, { color: th.colors.danger }]}>
                        {sg.error}
                      </Text>
                    ) : null}
                    {canRetry(sg.status) ? (
                      <Button
                        size="md"
                        variant="secondary"
                        label={t.meetings.detail.retrySegment}
                        onPress={() =>
                          void getSegmentQueue()
                            .retryFailed(sg.id)
                            .finally(() => void segments.refetch())
                        }
                      />
                    ) : null}
                  </View>
                </Card>
              ))}
            </View>
            <MeetingOutput part="notes" segments={segments.data ?? []} notes={notes.data ?? []} />
            <View style={{ flexDirection: 'row', gap: th.space.md }}>
              <Button
                variant="secondary"
                label={t.common.edit}
                onPress={() => go(`/meeting/${m.id}/edit`)}
              />
              <Button
                variant="danger"
                label={t.common.delete}
                loading={del.isPending}
                onPress={confirmDelete}
              />
            </View>
          </>
        ) : null}
        {step === 'transcript' ? (
          <MeetingOutput
            part="transcript"
            segments={segments.data ?? []}
            notes={notes.data ?? []}
          />
        ) : null}
        {step === 'summary' ? (
          <>
            <SummaryStep meeting={m} segments={segments.data ?? []}>
              <MeetingOutput
                part="summary"
                segments={segments.data ?? []}
                notes={notes.data ?? []}
              />
            </SummaryStep>
            <View style={{ gap: th.space.sm }}>
              {h(t.meetings.detail.actions)}
              {(actions.data ?? []).length === 0 ? (
                <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
                  {t.meetings.detail.actionsEmpty}
                </Text>
              ) : (
                actions.data!.map((a) => (
                  <Text key={a.id} style={[th.typography.body, { color: th.colors.text }]}>
                    {a.status === 'done' ? '☑' : '☐'} {a.title}
                    {a.due ? ` · ${formatDayOnly(a.due, now)}` : ''}
                  </Text>
                ))
              )}
            </View>
          </>
        ) : null}
        {step === 'minutes' ? <MinutesStep meeting={m} /> : null}
      </ScrollView>
    );
  };

  return (
    <Screen
      title={t.meetings.title}
      onBack={goBack}
      backLabel={t.common.close}
      right={
        m ? (
          <HeaderButton glyph="✎" label={t.common.edit} onPress={() => go(`/meeting/${id}/edit`)} />
        ) : undefined
      }
    >
      {body()}
    </Screen>
  );
}
