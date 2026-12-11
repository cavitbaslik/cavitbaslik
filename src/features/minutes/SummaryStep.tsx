import type { ReactNode } from 'react';
import { Alert, Text, View } from 'react-native';

import type { MeetingRow, SegmentRow } from '@/db';
import { getSegmentQueue } from '@/features/recording/services';
import { t } from '@/i18n';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { useTheme } from '@/ui/theme';

import { useAddActions, useBuildFinal, useMinutes } from './hooks';
import { readyForFinal } from './service';
import { isoToTr, parseContent } from './templates';
import { useState } from 'react';

/** Step 3: summary + final report + actions. `children` = per-slice summary output from the meeting screen. */
export function SummaryStep({
  meeting,
  segments,
  children,
}: {
  meeting: MeetingRow;
  segments: SegmentRow[];
  children: ReactNode;
}) {
  const th = useTheme();
  const minutes = useMinutes(meeting.id);
  const build = useBuildFinal(meeting.id);
  const add = useAddActions(meeting.id);
  const [msg, setMsg] = useState<string | null>(null);
  const content = parseContent(minutes.data?.content ?? null);
  const report = content?.report ?? null;
  const locked = !!minutes.data && minutes.data.status !== 'draft';
  const waiting = segments.filter((s) => s.status === 'summarizing' && !!s.error);
  const muted = [th.typography.body, { color: th.colors.textMuted }];
  const h = (text: string) => (
    <Text style={[th.typography.heading, { color: th.colors.text }]}>{text}</Text>
  );

  const addActions = () => {
    if (!report) return;
    setMsg(null);
    add.mutate(report, {
      onSuccess: (n) => setMsg(n ? t.minutes.actionsAdded(n) : t.minutes.actionsNone),
      onError: () => setMsg(t.minutes.actionsFailed),
    });
  };

  return (
    <View style={{ gap: th.space.lg }}>
      {meeting.engine === 'local' ? (
        <Text
          accessibilityRole="alert"
          style={[th.typography.bodyStrong, { color: th.colors.warning }]}
        >
          {t.minutes.localEngine}
        </Text>
      ) : null}
      {waiting.length > 0 ? (
        <Card>
          <Text style={[th.typography.bodyStrong, { color: th.colors.warning }]}>
            {waiting[0]!.error}
          </Text>
          <Button
            size="md"
            variant="secondary"
            label={t.minutes.retryNow}
            onPress={() => void getSegmentQueue().resume()}
          />
        </Card>
      ) : null}
      {children}
      <View style={{ gap: th.space.sm }}>
        {h(t.minutes.finalReport)}
        {report ? (
          <Card>
            {report.degraded ? (
              <Text style={[th.typography.caption, { color: th.colors.warning }]}>
                {t.minutes.finalDegraded}
              </Text>
            ) : null}
            <Text style={[th.typography.body, { color: th.colors.text }]}>
              {report.summary || t.meetings.output.summaryEmpty}
            </Text>
            {report.decisions.length ? (
              <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
                {t.minutes.decisions}
              </Text>
            ) : null}
            {report.decisions.map((d, i) => (
              <Text key={`d${i}`} style={muted}>
                • {d}
              </Text>
            ))}
            {report.actions.length ? (
              <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
                {t.minutes.actions}
              </Text>
            ) : null}
            {report.actions.map((a, i) => (
              <Text key={`a${i}`} style={muted}>
                • {a.who ? `${a.who}: ` : ''}
                {a.what}
                {a.due ? ` (${isoToTr(a.due)})` : ''}
              </Text>
            ))}
          </Card>
        ) : (
          <Text style={muted}>
            {readyForFinal(segments) ? t.minutes.finalEmpty : t.minutes.finalNotReady}
          </Text>
        )}
        {build.isError ? (
          <Text
            accessibilityRole="alert"
            style={[th.typography.caption, { color: th.colors.danger }]}
          >
            {build.error instanceof Error && build.error.message !== 'minutes_locked'
              ? t.minutes.finalFailed
              : t.minutes.locked}
          </Text>
        ) : null}
        {!locked ? (
          <Button
            variant="secondary"
            label={build.isPending ? t.minutes.building : t.minutes.buildFinal}
            disabled={!readyForFinal(segments) || build.isPending}
            loading={build.isPending}
            onPress={() =>
              minutes.data
                ? Alert.alert(t.minutes.regenerateTitle, t.minutes.regenerateMessage, [
                    { text: t.common.cancel, style: 'cancel' },
                    { text: t.minutes.regenerate, onPress: () => build.mutate() },
                  ])
                : build.mutate()
            }
          />
        ) : null}
        {report && report.actions.length ? (
          <>
            <Button label={t.minutes.addActions} loading={add.isPending} onPress={addActions} />
            <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
              {t.minutes.ownerHint}
            </Text>
          </>
        ) : null}
        {msg ? (
          <Text
            accessibilityRole="alert"
            style={[th.typography.caption, { color: th.colors.success }]}
          >
            {msg}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
