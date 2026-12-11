import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';

import { t } from '@/i18n';
import { seedDemoData } from '@/dev/seedDemoData';
import { useAuthStore, useSession } from '@/features/auth';
import { useKeepAudio } from '@/features/recording';
import { goBack } from '@/lib/nav';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { useTheme, useThemeStore, type ThemePreference } from '@/ui/theme';

import { ErrorLogSection } from './ErrorLogSection';
import { GeminiSection } from './GeminiSection';
import { ModelsSection } from './ModelsSection';
import { StorageSection } from './StorageSection';

const OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'system', label: t.settings.themeSystem },
  { value: 'light', label: t.settings.themeLight },
  { value: 'dark', label: t.settings.themeDark },
];

export function SettingsScreen() {
  const th = useTheme();
  const pref = useThemeStore((s) => s.preference);
  const setPref = useThemeStore((s) => s.setPreference);
  const signOut = useAuthStore((s) => s.signOut);
  const { orgId, userId, user } = useSession();
  const qc = useQueryClient();
  const keepAudio = useKeepAudio((s) => s.keepAudio);
  const setKeepAudio = useKeepAudio((s) => s.setKeepAudio);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const seed = async () => {
    setSeeding(true);
    try {
      await seedDemoData(orgId, userId);
      await qc.invalidateQueries();
      setSeedMsg(t.settings.seeded);
    } catch {
      setSeedMsg(t.settings.seedError);
    } finally {
      setSeeding(false);
    }
  };

  const label = [th.typography.label, { color: th.colors.text }];
  return (
    <Screen title={t.settings.title} onBack={goBack} backLabel={t.common.close}>
      <View style={{ padding: th.layout.screenPadding, gap: th.space.xl }}>
        <View style={{ gap: th.space.sm }}>
          <Text style={label}>{t.settings.theme}</Text>
          <SegmentedControl options={OPTIONS} value={pref} onChange={setPref} />
        </View>
        <ModelsSection />
        <GeminiSection />
        <StorageSection />
        <ErrorLogSection />
        <View style={{ gap: th.space.sm }}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Text style={label}>{t.settings.deleteAudio}</Text>
            <Switch value={!keepAudio} onValueChange={(v) => setKeepAudio(!v)} />
          </View>
          <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>
            {t.settings.deleteAudioHint}
          </Text>
        </View>
        <View style={{ gap: th.space.sm }}>
          <Text style={label}>{t.settings.account}</Text>
          {user ? (
            <Text style={[th.typography.body, { color: th.colors.textMuted }]}>
              {user.name} · {user.email}
            </Text>
          ) : null}
          <Button variant="danger" label={t.settings.signOut} onPress={() => void signOut()} />
        </View>
        {__DEV__ ? (
          <View style={{ gap: th.space.sm }}>
            <Text style={label}>{t.settings.developer}</Text>
            <Button
              variant="secondary"
              label={t.settings.seed}
              loading={seeding}
              onPress={() => void seed()}
            />
            {seedMsg ? (
              <Text style={[th.typography.caption, { color: th.colors.textMuted }]}>{seedMsg}</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
