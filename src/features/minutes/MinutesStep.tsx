import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { isMinutesEditable, type MeetingRow, type MinutesRow } from '@/db';
import { useSession } from '@/features/auth';
import { t } from '@/i18n';
import { logError } from '@/lib/errorLog';
import { formatDateInput, formatTimeInput } from '@/lib/datetime';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

import { exportMinutes, shareFile, type ExportFormat } from './exportFiles';
import {
  useApproveMinutes,
  useBuildFinal,
  useDistributeMinutes,
  useMinutes,
  useSaveMinutes,
} from './hooks';
import { parseContent, templateLabels, type MinutesDoc } from './templates';

type Field = keyof Omit<MinutesDoc, 'type'>;
const FIELDS: Field[] = [
  'title',
  'when',
  'participants',
  'agenda',
  'discussion',
  'decisions',
  'actions',
  'nextStep',
];

/** Step 4: editable draft -> owner approval (locks) -> export / share. */
export function MinutesStep({ meeting }: { meeting: MeetingRow }) {
  const th = useTheme();
  const { userId } = useSession();
  const q = useMinutes(meeting.id);
  const row = q.data ?? null;
  const build = useBuildFinal(meeting.id);
  const body = (
    <>
      {row ? (
        <Editor key={row.id} row={row} meeting={meeting} userId={userId} />
      ) : (
        <View style={{ gap: th.space.md }}>
          <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
            {t.minutes.noDraft}
          </Text>
          <Button
            label={t.minutes.createDraft}
            loading={build.isPending}
            onPress={() => build.mutate()}
          />
          {build.isError ? (
            <Text style={[th.typography.caption, { color: th.colors.danger }]}>
              {t.minutes.finalFailed}
            </Text>
          ) : null}
        </View>
      )}
    </>
  );
  return body;
}

function Editor({
  row,
  meeting,
  userId,
}: {
  row: MinutesRow;
  meeting: MeetingRow;
  userId: string;
}) {
  const th = useTheme();
  const content = parseContent(row.content);
  const [doc, setDoc] = useState<MinutesDoc | null>(content?.doc ?? null);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = useSaveMinutes(meeting.id);
  const approve = useApproveMinutes(meeting.id);
  const distribute = useDistributeMinutes(meeting.id);
  const build = useBuildFinal(meeting.id);
  const editable = isMinutesEditable(row.status);
  const isOwner = meeting.owner_id === userId;
  const L = templateLabels(doc?.type ?? meeting.type);

  // Draft saved/regenerated elsewhere -> reload fields (state adjusted during render, not in an effect).
  const [seen, setSeen] = useState(row.content);
  if (row.content !== seen) {
    setSeen(row.content);
    setDoc(parseContent(row.content)?.doc ?? null);
  }

  if (!doc) return <Text style={{ color: th.colors.danger }}>{t.common.error}</Text>;

  const label = (f: Field): string =>
    f === 'discussion'
      ? L.discussion
      : f === 'decisions'
        ? L.decisions
        : f === 'actions'
          ? L.actions
          : f === 'nextStep'
            ? L.nextStep
            : t.minutes.fields[f];
  const flash = (text: string, error = false) => setMsg({ text, error });

  const persist = async (): Promise<boolean> => {
    try {
      await save.mutateAsync({ row, doc });
      return true;
    } catch (e) {
      logError('minutes.save', e);
      flash(t.minutes.saveFailed, true);
      return false;
    }
  };

  const onApprove = () =>
    Alert.alert(t.minutes.approveTitle, t.minutes.approveMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.minutes.approve,
        onPress: () =>
          void (async () => {
            if (!(await persist())) return;
            try {
              await approve.mutateAsync({ id: row.id, userId });
            } catch (e) {
              logError('minutes.approve', e);
              flash(t.common.error, true);
            }
          })(),
      },
    ]);

  const exportAs = async (format: ExportFormat, thenDistribute = false) => {
    setBusy(true);
    setMsg(null);
    try {
      const uri = await exportMinutes(doc, format);
      const shared = await shareFile(uri, format);
      if (!shared) flash(t.minutes.shareUnavailable, true);
      else if (thenDistribute) await distribute.mutateAsync(row.id);
    } catch (e) {
      logError('minutes.export', e);
      flash(t.minutes.exportFailed, true);
    } finally {
      setBusy(false);
    }
  };

  const statusColor = editable ? th.colors.warning : th.colors.success;
  return (
    <View style={{ gap: th.space.lg }}>
      <Text style={[th.typography.bodyStrong, { color: statusColor }]}>
        {t.minutes.status[row.status]}
        {row.approved_at
          ? ` · ${t.minutes.approvedAt(`${formatDateInput(row.approved_at)} ${formatTimeInput(row.approved_at)}`)}`
          : ''}
      </Text>
      {!editable ? (
        <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
          {t.minutes.locked}
        </Text>
      ) : null}
      {FIELDS.map((f) =>
        editable ? (
          <TextField
            key={f}
            label={label(f)}
            value={doc[f]}
            multiline={f !== 'title' && f !== 'when'}
            onChangeText={(v) => setDoc({ ...doc, [f]: v })}
            placeholder={f === 'actions' ? t.minutes.actionsFormat : undefined}
          />
        ) : doc[f].trim() ? (
          <Card key={f}>
            <Text style={[th.typography.label, { color: th.colors.textMuted }]}>{label(f)}</Text>
            <Text selectable style={[th.typography.body, { color: th.colors.text }]}>
              {doc[f]}
            </Text>
          </Card>
        ) : null,
      )}
      {msg ? (
        <Text
          accessibilityRole="alert"
          style={[
            th.typography.caption,
            { color: msg.error ? th.colors.danger : th.colors.success },
          ]}
        >
          {msg.text}
        </Text>
      ) : null}
      {editable ? (
        <View style={{ gap: th.space.sm }}>
          <Button
            label={t.minutes.save}
            loading={save.isPending}
            onPress={() =>
              void persist().then((ok) => {
                if (ok) flash(t.minutes.saved);
              })
            }
          />
          {isOwner ? (
            <Button
              variant="secondary"
              label={t.minutes.approve}
              loading={approve.isPending}
              onPress={onApprove}
            />
          ) : (
            <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
              {t.minutes.onlyOwner}
            </Text>
          )}
          <Button
            variant="secondary"
            label={t.minutes.regenerate}
            loading={build.isPending}
            onPress={() =>
              Alert.alert(t.minutes.regenerateTitle, t.minutes.regenerateMessage, [
                { text: t.common.cancel, style: 'cancel' },
                { text: t.minutes.regenerate, onPress: () => build.mutate() },
              ])
            }
          />
        </View>
      ) : null}
      <View style={{ gap: th.space.sm }}>
        <View style={{ flexDirection: 'row', gap: th.space.sm }}>
          {(['pdf', 'html', 'txt'] as const).map((f) => (
            <Button
              key={f}
              size="md"
              variant="secondary"
              disabled={busy}
              label={
                f === 'pdf'
                  ? t.minutes.exportPdf
                  : f === 'html'
                    ? t.minutes.exportHtml
                    : t.minutes.exportText
              }
              onPress={() => void exportAs(f)}
            />
          ))}
        </View>
        {!editable ? (
          <>
            <Button
              label={t.minutes.distribute}
              loading={busy}
              onPress={() => void exportAs('pdf', true)}
            />
            <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
              {t.minutes.distributeHint}
            </Text>
          </>
        ) : null}
      </View>
    </View>
  );
}
