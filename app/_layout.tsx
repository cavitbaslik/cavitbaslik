import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';

import { selectIsSignedIn, useAuthStore } from '@/features/auth';
import { installGlobalErrorHandlers, logError } from '@/lib/errorLog';
import { hydrateTheme } from '@/ui';
import { AppErrorBoundary } from '@/ui/AppErrorBoundary';
import { recordingController, resumeSegmentQueue, startAiAutostart } from '@/features/recording';

installGlobalErrorHandlers();
hydrateTheme();
const queryClient = new QueryClient();

export default function RootLayout() {
  const signedIn = useAuthStore(selectIsSignedIn);
  // Continue half-done segments, then rescue audio left by a crash/kill (registered in the DB).
  useEffect(() => {
    void (async () => {
      try {
        startAiAutostart();
        await resumeSegmentQueue();
        recordingController.recoverOrphans();
      } catch (e) {
        logError('startup-recovery', e);
      }
    })();
  }, []);
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="meeting/new" options={{ presentation: 'modal' }} />
            <Stack.Screen name="meeting/[id]/index" />
            <Stack.Screen name="meeting/[id]/edit" options={{ presentation: 'modal' }} />
            <Stack.Screen name="settings" />
            <Stack.Screen name="more" />
            <Stack.Screen name="teams" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
