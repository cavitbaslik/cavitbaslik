import { Alert, Text, View } from 'react-native';

import { MODEL_CATALOG } from '@/ai/models/catalog';
import type { ModelStatus } from '@/ai/models/ModelManager';
import { t } from '@/i18n';
import { logError } from '@/lib/errorLog';
import { getModelManager, setPreferredModel, useModels } from '@/features/recording';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';

import { formatBytes } from './storageView';

const m = t.settings.models;
const whisper = MODEL_CATALOG.filter((x) => x.kind === 'whisper');

export function ModelsSection() {
  const th = useTheme();
  const statuses = useModels((s) => s.statuses);
  const preferredId = useModels((s) => s.preferredId);

  const run = (fn: (mm: Awaited<ReturnType<typeof getModelManager>>) => Promise<unknown>) =>
    void getModelManager()
      .then(fn)
      .catch((e) => logError('models.action', e));

  const start = (id: string, size: number) => {
    // No connectivity API (netinfo not installed): always ask, never assume Wi-Fi.
    Alert.alert(m.cellularTitle, m.cellularMessage(formatBytes(size)), [
      { text: t.common.cancel, style: 'cancel' },
      { text: m.download, onPress: () => run((mm) => mm.download(id, { confirmCellular: true })) },
    ]);
  };
  const remove = (id: string) =>
    Alert.alert(m.confirmDeleteTitle, m.confirmDeleteMessage, [
      { text: t.common.cancel, style: 'cancel' },
      { text: m.delete, style: 'destructive', onPress: () => run((mm) => mm.delete(id)) },
    ]);

  const muted = [th.typography.caption, { color: th.colors.textMuted }];
  return (
    <View style={{ gap: th.space.sm }}>
      <Text style={[th.typography.label, { color: th.colors.text }]}>{m.title}</Text>
      <Text style={muted}>{m.hint}</Text>
      {whisper.map((spec) => {
        const st: ModelStatus | undefined = statuses.find((x) => x.id === spec.id);
        const state = st?.state ?? 'not_installed';
        const frac = st && st.totalBytes > 0 ? Math.min(1, st.receivedBytes / st.totalBytes) : 0;
        const busy = state === 'downloading' || state === 'verifying';
        return (
          <View key={spec.id} style={{ gap: th.space.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
                {spec.label}
                {spec.id === 'whisper-base-q5' ? ` · ${m.defaultTag}` : ''}
              </Text>
              <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
                {formatBytes(spec.sizeBytes)}
              </Text>
            </View>
            <Text style={muted}>
              {m.states[state]}
              {state === 'installed' && preferredId === spec.id ? ` · ${m.active}` : ''}
              {busy || state === 'paused' ? ` · %${Math.round(frac * 100)}` : ''}
            </Text>
            {busy || state === 'paused' ? (
              <View
                accessibilityRole="progressbar"
                style={{
                  height: 8,
                  borderRadius: 4,
                  overflow: 'hidden',
                  backgroundColor: th.colors.border,
                }}
              >
                <View
                  style={{
                    height: 8,
                    width: `${Math.round(frac * 100)}%`,
                    backgroundColor: th.colors.accent,
                  }}
                />
              </View>
            ) : null}
            {state === 'failed' ? (
              <Text style={[th.typography.caption, { color: th.colors.danger }]}>
                {m.downloadError}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: th.space.sm, flexWrap: 'wrap' }}>
              {state === 'not_installed' || state === 'failed' ? (
                <Button
                  size="md"
                  label={state === 'failed' ? m.retry : m.download}
                  onPress={() => start(spec.id, spec.sizeBytes)}
                />
              ) : null}
              {state === 'downloading' ? (
                <Button
                  variant="secondary"
                  label={m.pause}
                  onPress={() => run((mm) => mm.pause(spec.id))}
                />
              ) : null}
              {state === 'paused' ? (
                <Button label={m.resume} onPress={() => run((mm) => mm.resume(spec.id))} />
              ) : null}
              {state === 'installed' && preferredId !== spec.id ? (
                <Button
                  variant="secondary"
                  label={m.use}
                  onPress={() => void setPreferredModel(spec.id)}
                />
              ) : null}
              {state === 'installed' || state === 'paused' || state === 'failed' ? (
                <Button variant="danger" label={m.delete} onPress={() => remove(spec.id)} />
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
