import { useState } from 'react';
import { Text, View } from 'react-native';

import { SummarizeError } from '@/ai/summarize/errors';
import { GeminiClient } from '@/ai/summarize/GeminiSummarizer';
import { geminiKey, maskKey } from '@/ai/summarize/secrets';
import { getSegmentQueue } from '@/features/recording/services';
import { t } from '@/i18n';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

/** TEMPORARY dev section: the user's own Gemini key, stored only on this device (secrets.json). */
export function GeminiSection() {
  const th = useTheme();
  const [saved, setSaved] = useState<string | null>(() => {
    try {
      return geminiKey.get();
    } catch {
      return null;
    }
  });
  const [input, setInput] = useState('');
  const [reveal, setReveal] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [testing, setTesting] = useState(false);
  const g = t.settings.gemini;

  const save = () => {
    const key = input.trim();
    if (!key) return;
    if (!geminiKey.set(key)) return setMsg({ text: g.saveFailed, error: true });
    setSaved(key);
    setInput('');
    setReveal(false);
    setMsg({ text: g.saved, error: false });
    void getSegmentQueue().resume(); // continue slices that were waiting for the key
  };

  const remove = () => {
    geminiKey.set(null);
    setSaved(null);
    setReveal(false);
    setMsg({ text: g.removed, error: false });
  };

  const test = async () => {
    const key = input.trim() || saved;
    setMsg(null);
    if (!key) return setMsg({ text: g.noKey, error: true });
    setTesting(true);
    try {
      await new GeminiClient({ getApiKey: () => key, networkRetries: 0 }).ping();
      setMsg({ text: g.testOk, error: false });
    } catch (e) {
      // Only fixed Turkish messages (never the key or response bodies).
      setMsg({ text: e instanceof SummarizeError ? e.message : t.common.error, error: true });
    } finally {
      setTesting(false);
    }
  };

  const cap = [th.typography.caption, { color: th.colors.textMuted }];
  return (
    <View style={{ gap: th.space.sm }}>
      <Text style={[th.typography.label, { color: th.colors.text }]}>{g.title}</Text>
      <Text style={cap}>{g.hint}</Text>
      <Text style={cap}>{g.security}</Text>
      {saved ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.space.sm }}>
          <Text
            selectable={reveal}
            style={[th.typography.body, { color: th.colors.text, flex: 1 }]}
          >
            {reveal ? saved : maskKey(saved)}
          </Text>
          <Button
            size="md"
            variant="secondary"
            label={reveal ? g.hide : g.show}
            onPress={() => setReveal(!reveal)}
          />
          <Button size="md" variant="danger" label={g.remove} onPress={remove} />
        </View>
      ) : null}
      <TextField
        label={g.label}
        value={input}
        onChangeText={setInput}
        placeholder={g.placeholder}
        secureTextEntry={!reveal}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
        spellCheck={false}
      />
      <View style={{ flexDirection: 'row', gap: th.space.sm }}>
        <Button label={g.save} disabled={!input.trim()} onPress={save} />
        <Button
          variant="secondary"
          label={testing ? g.testing : g.test}
          loading={testing}
          onPress={() => void test()}
        />
      </View>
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
    </View>
  );
}
