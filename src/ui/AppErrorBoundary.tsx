import { Component, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { t } from '@/i18n';
import { describeError, logError } from '@/lib/errorLog';

interface State {
  error: unknown;
}

/** Root error boundary: logs the error and shows a recoverable screen instead of closing the app. */
export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error ?? new Error('unknown') };
  }

  componentDidCatch(error: unknown) {
    logError('render', error);
  }

  render() {
    if (this.state.error == null) return this.props.children;
    // Plain styles on purpose: the theme itself may be what failed.
    return (
      <View style={{ flex: 1, padding: 24, paddingTop: 64, gap: 16, backgroundColor: '#fff' }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: '#222' }}>{t.errors.title}</Text>
        <Text style={{ fontSize: 14, color: '#555' }}>{t.errors.detail}</Text>
        <ScrollView style={{ flex: 1, backgroundColor: '#f4f4f4', padding: 8 }}>
          <Text selectable style={{ fontSize: 12, color: '#900' }}>
            {describeError(this.state.error)}
          </Text>
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          onPress={() => this.setState({ error: null })}
          style={{ backgroundColor: '#C2185B', padding: 14, borderRadius: 8, alignItems: 'center' }}
        >
          <Text style={{ color: '#fff', fontWeight: '600' }}>{t.errors.retry}</Text>
        </Pressable>
      </View>
    );
  }
}
