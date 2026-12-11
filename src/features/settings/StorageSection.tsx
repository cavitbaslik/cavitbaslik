import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import type { CleanupSuggestion } from '@/ai/storage/StorageBudget';
import { t } from '@/i18n';
import {
  deleteSegmentAudio,
  getStorageBudget,
  inProgressStats,
  recordingsStats,
} from '@/features/recording';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';

import { deletableSuggestions, formatBytes, totalReclaimable, usageFraction } from './storageView';

export function StorageSection() {
  const th = useTheme();
  const q = useQuery({ queryKey: ['storage', 'usage'], queryFn: () => getStorageBudget().usage() });
  const usage = q.data ?? null;
  const folders = useQuery({
    queryKey: ['storage', 'folders'],
    queryFn: () => ({ rec: recordingsStats(), prog: inProgressStats() }),
  });
  const [loadFailed, setLoadFailed] = useState(false);
  const error = q.isError || loadFailed;
  const setError = setLoadFailed;
  const load = async () => {
    await q.refetch();
    await folders.refetch();
  };
  const [items, setItems] = useState<CleanupSuggestion[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const suggest = async () => {
    setMsg(null);
    try {
      setItems(await getStorageBudget().suggestCleanup(Number.MAX_SAFE_INTEGER));
    } catch {
      setError(true);
    }
  };

  const deletable = items ? deletableSuggestions(items) : [];
  const confirmDelete = () =>
    Alert.alert(t.settings.storage.confirmTitle, t.settings.storage.confirmMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () =>
          void (async () => {
            for (const i of deletable) await deleteSegmentAudio(i.id, i.path);
            setItems(null);
            setMsg(t.settings.storage.deleted);
            await load();
          })(),
      },
    ]);

  const muted = [th.typography.caption, { color: th.colors.textMuted }];
  const line = (label: string, bytes: number) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={[th.typography.body, { color: th.colors.text }]}>{label}</Text>
      <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
        {formatBytes(bytes)}
      </Text>
    </View>
  );

  return (
    <View style={{ gap: th.space.sm }}>
      <Text style={[th.typography.label, { color: th.colors.text }]}>
        {t.settings.storage.title}
      </Text>
      {error ? <Text style={muted}>{t.settings.storage.loadError}</Text> : null}
      {usage ? (
        <>
          <Text style={[th.typography.body, { color: th.colors.text }]}>
            {t.settings.storage.total}: {formatBytes(usage.totalBytes)} {t.settings.storage.of}
          </Text>
          <View
            accessibilityRole="progressbar"
            style={{
              height: 10,
              borderRadius: 5,
              overflow: 'hidden',
              backgroundColor: th.colors.border,
            }}
          >
            <View
              style={{
                height: 10,
                width: `${Math.round(usageFraction(usage.totalBytes, usage.limitBytes) * 100)}%`,
                backgroundColor: th.colors.accent,
              }}
            />
          </View>
          {line(t.settings.storage.db, usage.dbBytes)}
          {line(t.settings.storage.audio, usage.audioBytes)}
          {line(t.settings.storage.models, usage.modelBytes)}
          {line(t.settings.storage.free, usage.freeBytes)}
        </>
      ) : null}
      {folders.data ? (
        <>
          {[
            [t.settings.storage.recordingsFolder, folders.data.rec],
            [t.settings.storage.inProgressFolder, folders.data.prog],
          ].map(([label, f]) => (
            <View key={label as string}>
              <Text style={[th.typography.body, { color: th.colors.text }]}>
                {label as string}: {t.settings.storage.filesCount((f as { files: number }).files)} ·{' '}
                {formatBytes((f as { bytes: number }).bytes)}
              </Text>
              <Text selectable style={muted}>
                {(f as { path: string }).path}
              </Text>
            </View>
          ))}
        </>
      ) : null}
      <Button
        variant="secondary"
        label={t.settings.storage.cleanup}
        onPress={() => void suggest()}
      />
      {msg ? <Text style={muted}>{msg}</Text> : null}
      {items ? (
        items.length === 0 ? (
          <Text style={muted}>{t.settings.storage.cleanupEmpty}</Text>
        ) : (
          <View style={{ gap: th.space.xs }}>
            <Text style={[th.typography.bodyStrong, { color: th.colors.text }]}>
              {t.settings.storage.cleanupTitle} · {formatBytes(totalReclaimable(items))}
            </Text>
            {items.map((i) => (
              <Text key={`${i.kind}-${i.id}`} style={muted}>
                {i.kind === 'audio' ? t.settings.storage.audioItem : t.settings.storage.modelItem} ·{' '}
                {formatBytes(i.bytes)}
              </Text>
            ))}
            {deletable.length < items.length ? (
              <Text style={muted}>{t.settings.storage.modelDeleteSoon}</Text>
            ) : null}
            {deletable.length > 0 ? (
              <Button
                variant="danger"
                label={t.settings.storage.deleteAll}
                onPress={confirmDelete}
              />
            ) : null}
          </View>
        )
      ) : null}
    </View>
  );
}
