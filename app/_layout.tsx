import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';

import { selectIsSignedIn, useAuthStore } from '@/features/auth';
import { recordingController } from '@/features/recording';

const queryClient = new QueryClient();

export default function RootLayout() {
  const signedIn = useAuthStore(selectIsSignedIn);
  // Rescue audio left by a crash/kill during a previous recording.
  useEffect(() => {
    try {
      recordingController.recoverOrphans();
    } catch (e) {
      console.warn('[recording] orphan recovery failed', e);
    }
  }, []);
  return (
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
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}
