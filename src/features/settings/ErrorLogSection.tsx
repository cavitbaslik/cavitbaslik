import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { t } from '@/i18n';
import { clearErrorLog, readErrorLog } from '@/lib/errorLog';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';

/** Shows the persistent error log as full on-screen text (no clipboard dependency). */
export function ErrorLogSection() {
  const th = useTheme();
  const [text, setText] = useState<string | null>(null);
  return (
    <View style={{ gap: th.space.sm }}>
      <Text style={[th.typography.label, { color: th.colors.text }]}>{t.errors.logTitle}</Text>
      <View style={{ flexDirection: 'row', gap: th.space.sm }}>
        <Button
          variant="secondary"
          label={text === null ? t.errors.logShow : t.errors.logHide}
          onPress={() => setText(text === null ? readErrorLog() : null)}
        />
        <Button
          variant="secondary"
          label={t.errors.logClear}
          onPress={() => {
            clearErrorLog();
            setText(text === null ? null : '');
          }}
        />
      </View>
      {text !== null ? (
        <ScrollView
          nestedScrollEnabled
          style={{ maxHeight: 360, backgroundColor: th.colors.surfaceAlt, padding: th.space.sm }}
        >
          <Text selectable style={[th.typography.caption, { color: th.colors.text }]}>
            {text || t.errors.logEmpty}
          </Text>
        </ScrollView>
      ) : null}
    </View>
  );
}
