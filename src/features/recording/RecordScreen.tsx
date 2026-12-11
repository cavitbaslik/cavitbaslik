import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMeeting, useMeetingList, useQuickMeeting } from '@/features/meetings';
import { t } from '@/i18n';
import { formatWhen } from '@/lib/datetime';
import { formatDuration } from '@/lib/format';
import { logError } from '@/lib/errorLog';
import { go, goBack, replace } from '@/lib/nav';
import { useNow } from '@/lib/useNow';
import { Button, Card, TextField, useTheme } from '@/ui';

import { LevelMeter } from './LevelMeter';
import { recordingController, selectTimeline, useRecordingStore } from './RecordingController';
import { summaryToParams } from './savedSummary';
import { SegmentTimeline } from './SegmentTimeline';

type Problem = 'permission' | 'storage' | 'busy' | 'error' | null;

export function RecordScreen() {
  const { meetingId, autostart } = useLocalSearchParams<{
    meetingId?: string;
    autostart?: string;
  }>();
  if (!meetingId) return <RecordHome />;
  return <ActiveRecording meetingId={meetingId} autostart={autostart === '1'} />;
}

/** Empty state of the record tab: quick record, pick a planned meeting, or create one. */
export function RecordHome() {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const quick = useQuickMeeting();
  const now = useNow();
  const planned = useMeetingList({ scope: 'upcoming', limit: 5 });
  const [failed, setFailed] = useState(false);

  const startQuick = () => {
    setFailed(false);
    quick.mutate(undefined, {
      onSuccess: (m) => replace(`/record?meetingId=${m.id}&autostart=1`),
      onError: () => setFailed(true),
    });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: th.colors.bg }}
      contentContainerStyle={{
        padding: th.layout.screenPadding,
        paddingBottom: Math.max(insets.bottom, th.space.xl),
        gap: th.space.lg,
      }}
    >
      <Button
        size="lg"
        fullWidth
        loading={quick.isPending}
        label={`● ${t.record.quickRecord}`}
        onPress={startQuick}
      />
      <Text style={[th.typography.caption, { color: th.colors.textMuted, textAlign: 'center' }]}>
        {t.record.quickRecordHint}
      </Text>
      {failed ? (
        <Text accessibilityRole="alert" style={[th.typography.body, { color: th.colors.danger }]}>
          {t.record.quickError}
        </Text>
      ) : null}

      <View style={{ gap: th.space.sm }}>
        <Text style={[th.typography.label, { color: th.colors.text }]}>{t.record.pickPlanned}</Text>
        {(planned.data ?? []).length === 0 ? (
          <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
            {t.record.noPlanned}
          </Text>
        ) : (
          planned.data!.map((m) => (
            <Card
              key={m.id}
              accessibilityLabel={m.title}
              onPress={() => replace(`/record?meetingId=${m.id}&autostart=1`)}
            >
              <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>{m.title}</Text>
              <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
                {formatWhen(m.scheduled_at, now)}
              </Text>
            </Card>
          ))
        )}
      </View>

      <Button
        fullWidth
        variant="secondary"
        label={t.record.createMeeting}
        onPress={() => go('/meeting/new')}
      />
    </ScrollView>
  );
}

function ActiveRecording({ meetingId, autostart }: { meetingId: string; autostart?: boolean }) {
  const th = useTheme();
  const c = th.colors;
  const insets = useSafeAreaInsets();
  const meeting = useMeeting(meetingId);
  const snap = useRecordingStore((s) => s.snapshot);
  const levels = useRecordingStore((s) => s.levels);
  const marks = useRecordingStore((s) => s.marks);
  // Select stable slices and derive the timeline in useMemo: a selector returning a fresh array
  // makes zustand v5 loop forever ("Maximum update depth exceeded") and crashed release builds.
  const closed = useRecordingStore((s) => s.closed);
  const timeline = useMemo(() => selectTimeline({ snapshot: snap, closed }), [snap, closed]);
  const [problem, setProblem] = useState<Problem>(null);
  const [problemMsg, setProblemMsg] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');

  const mine = snap.meetingId === meetingId;
  const state = mine ? snap.state : 'idle';
  const active = state !== 'idle';

  const start = useCallback(async () => {
    setProblem(null);
    setProblemMsg(null);
    try {
      const r = await recordingController.start(meetingId);
      if (!r.ok) {
        setProblem(r.reason);
        setProblemMsg(r.message ?? null);
      }
    } catch (e) {
      logError('recordScreen.start', e);
      setProblem('error');
    }
  }, [meetingId]);

  const autoStarted = useRef(false);
  useEffect(() => {
    if (autostart && !autoStarted.current && state === 'idle') {
      autoStarted.current = true;
      void start().catch((e) => logError('recordScreen.autostart', e));
    }
  }, [autostart, state, start]);

  const finish = useCallback(() => {
    Alert.alert(t.record.finishTitle, t.record.finishMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.record.finish,
        style: 'destructive',
        onPress: () =>
          void recordingController
            .finish()
            .then((sum) => replace(`/meeting/${meetingId}?${summaryToParams(sum)}`))
            .catch((e) => {
              logError('recordScreen.finish', e);
              replace(`/meeting/${meetingId}`);
            }),
      },
    ]);
  }, [meetingId]);

  const confirmExit = useCallback(() => {
    if (!active) return false;
    Alert.alert(t.record.exitTitle, t.record.exitMessage, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.record.exitKeep, onPress: goBack },
      { text: t.record.finish, style: 'destructive', onPress: finish },
    ]);
    return true;
  }, [active, finish]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', confirmExit);
    return () => sub.remove();
  }, [confirmExit]);

  const onMain = () => {
    if (state === 'idle') void start().catch((e) => logError('recordScreen.start', e));
    else if (state === 'recording') recordingController.pause();
    else recordingController.resume();
  };

  const saveNote = () => {
    recordingController.addNote(note);
    setNote('');
    setNoteOpen(false);
  };

  const problemText =
    problem === 'permission'
      ? t.record.permissionDenied
      : problem === 'storage'
        ? (problemMsg ?? t.record.storageLow)
        : problem === 'busy'
          ? t.record.busy
          : problem === 'error'
            ? t.record.startError
            : null;

  const mainLabel =
    state === 'idle' ? t.record.start : state === 'recording' ? t.record.pause : t.record.resume;
  const size = th.touch.recordButton;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <View style={{ padding: th.layout.screenPadding, gap: th.space.xs }}>
        <Text numberOfLines={1} style={[th.typography.title, { color: c.text }]}>
          {meeting.data?.title ?? ''}
        </Text>
        <Text
          style={[th.typography.label, { color: state === 'paused' ? c.warning : c.recording }]}
        >
          {state === 'idle'
            ? t.record.ready
            : state === 'paused'
              ? t.record.paused
              : `● ${t.record.recording}`}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: th.layout.screenPadding, gap: th.space.lg }}>
        <Text
          accessibilityRole="timer"
          style={[th.typography.timer, { color: c.text, textAlign: 'center' }]}
        >
          {formatDuration(snap.elapsedMs && mine ? snap.elapsedMs : 0)}
        </Text>
        <LevelMeter levels={levels} active={state === 'recording'} />
        {active ? <SegmentTimeline items={timeline} /> : null}

        {problemText ? (
          <View
            accessibilityRole="alert"
            style={{
              backgroundColor: c.accentSoft,
              borderRadius: th.radius.md,
              padding: th.space.md,
              gap: th.space.sm,
            }}
          >
            <Text style={[th.typography.body, { color: c.danger }]}>{problemText}</Text>
            {problem === 'permission' ? (
              <Button
                label={t.record.openSettings}
                variant="secondary"
                onPress={() => void Linking.openSettings()}
              />
            ) : null}
          </View>
        ) : null}

        <Text style={[th.typography.caption, { color: c.textMuted }]}>
          {meeting.data?.location_mode === 'online'
            ? t.record.speakerHint
            : t.record.backgroundNote}
        </Text>

        {marks.length ? (
          <View style={{ gap: th.space.sm }}>
            <Text style={[th.typography.label, { color: c.textMuted }]}>{t.record.notes}</Text>
            {marks.map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', gap: th.space.sm }}>
                <Text style={[th.typography.label, { color: c.accent }]}>
                  {formatDuration(m.atMs)}
                </Text>
                <Text style={[th.typography.body, { color: c.text, flex: 1 }]}>
                  {m.kind === 'bookmark' ? `📌 ${m.text}` : m.text}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {noteOpen ? (
        <View style={{ padding: th.layout.screenPadding, gap: th.space.sm }}>
          <TextField
            label={t.record.addNote}
            placeholder={t.record.notePlaceholder}
            value={note}
            onChangeText={setNote}
            multiline
            autoFocus
          />
          <Button label={t.record.noteSave} onPress={saveNote} disabled={!note.trim()} />
        </View>
      ) : null}

      <View
        style={{
          paddingHorizontal: th.layout.screenPadding,
          paddingBottom: Math.max(insets.bottom, th.space.lg),
          gap: th.space.lg,
        }}
      >
        {active ? (
          <View style={{ flexDirection: 'row', gap: th.space.sm }}>
            <Button
              variant="secondary"
              label={`📌 ${t.record.bookmark}`}
              onPress={() => recordingController.addBookmark(t.record.bookmarkItem)}
            />
            <Button
              variant="secondary"
              label={`✎ ${t.record.addNote}`}
              onPress={() => setNoteOpen((v) => !v)}
            />
          </View>
        ) : null}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: th.space.xxl,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mainLabel}
            onPress={onMain}
            style={[
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: state === 'paused' ? c.warning : c.recording,
                alignItems: 'center',
                justifyContent: 'center',
              },
              th.shadow.record,
            ]}
          >
            <Text style={{ color: c.textOnAccent, fontSize: 32 }}>
              {state === 'recording' ? '⏸' : state === 'paused' ? '▶' : '●'}
            </Text>
          </Pressable>
          {active ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.record.finish}
              onPress={finish}
              style={{
                width: th.touch.recordButtonCompact,
                height: th.touch.recordButtonCompact,
                borderRadius: th.touch.recordButtonCompact / 2,
                backgroundColor: c.surfaceAlt,
                borderWidth: 1,
                borderColor: c.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: c.text, fontSize: 24 }}>■</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}
