import { Text, View } from 'react-native';

import type { NoteRow, SegmentRow } from '@/db';
import { t } from '@/i18n';
import { formatDuration } from '@/lib/format';
import { selectWhisperInstalled, useModels } from '@/features/recording';
import { Card, useTheme } from '@/ui';

import { buildReports, buildSummary, buildTranscript } from './outputView';

/** Transcript, summary, segment reports, notes and bookmarks of a meeting (read-only). */
export function MeetingOutput({
  segments,
  notes,
  part,
}: {
  segments: SegmentRow[];
  notes: NoteRow[];
  /** Which step of the workspace to render. */
  part: 'transcript' | 'summary' | 'notes';
}) {
  const th = useTheme();
  const modelInstalled = useModels(selectWhisperInstalled);
  const modelReady = useModels((s) => s.ready);
  const waiting = segments.some((s) => s.status === 'queued');
  const transcript = buildTranscript(segments);
  const reports = buildReports(segments);
  const summary = buildSummary(reports);
  const muted = [th.typography.body, { color: th.colors.textMuted }];
  const h = (text: string) => (
    <Text style={[th.typography.heading, { color: th.colors.text }]}>{text}</Text>
  );
  const o = t.meetings.output;
  return (
    <>
      {part === 'transcript' ? (
        <View style={{ gap: th.space.sm }}>
          {h(o.transcript)}
          {waiting && modelReady && !modelInstalled ? (
            <Text style={[th.typography.caption, { color: th.colors.warning }]}>
              {o.modelMissing}
            </Text>
          ) : null}
          {transcript.length === 0 ? (
            <Text style={muted}>{o.transcriptEmpty}</Text>
          ) : (
            transcript.map((l, i) => (
              <View key={`${l.atMs}-${i}`} style={{ flexDirection: 'row', gap: th.space.sm }}>
                <Text style={[th.typography.label, { color: th.colors.accent }]}>
                  {formatDuration(l.atMs)}
                </Text>
                <Text style={[th.typography.body, { color: th.colors.text, flex: 1 }]}>
                  {l.speaker ? `${l.speaker}: ` : ''}
                  {l.text}
                </Text>
              </View>
            ))
          )}
        </View>
      ) : null}
      {part === 'summary' ? (
        <>
          <View style={{ gap: th.space.sm }}>
            {h(o.summary)}
            <Text style={summary ? [th.typography.body, { color: th.colors.text }] : muted}>
              {summary || o.summaryEmpty}
            </Text>
          </View>
          <View style={{ gap: th.space.sm }}>
            {h(o.segmentReports)}
            {reports.length === 0 ? (
              <Text style={muted}>{o.reportsEmpty}</Text>
            ) : (
              reports.map((r) => (
                <Card key={r.idx}>
                  <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
                    {t.meetings.detail.segmentLabel} {r.idx + 1}
                  </Text>
                  <Text style={[th.typography.body, { color: th.colors.text }]}>
                    {r.summary || o.summaryEmpty}
                  </Text>
                  {r.decisions.map((d, i) => (
                    <Text key={`d${i}`} style={muted}>
                      {o.decision}: {d}
                    </Text>
                  ))}
                  {r.actions.map((a, i) => (
                    <Text key={`a${i}`} style={muted}>
                      {o.action}: {a}
                    </Text>
                  ))}
                </Card>
              ))
            )}
          </View>
        </>
      ) : null}
      {part === 'notes' ? (
        <View style={{ gap: th.space.sm }}>
          {h(o.notes)}
          {notes.length === 0 ? (
            <Text style={muted}>{o.notesEmpty}</Text>
          ) : (
            notes.map((n) => (
              <View key={n.id} style={{ flexDirection: 'row', gap: th.space.sm }}>
                <Text style={[th.typography.label, { color: th.colors.accent }]}>
                  {n.at_ms === null ? '—' : formatDuration(n.at_ms)}
                </Text>
                <Text style={[th.typography.body, { color: th.colors.text, flex: 1 }]}>
                  {n.is_bookmark ? `📌 ${n.text}` : n.text}
                </Text>
              </View>
            ))
          )}
        </View>
      ) : null}
    </>
  );
}
