import { Stack } from 'expo-router';

// Without this, the first screen alphabetically (forgot-password/join) can open first.
export const unstable_settings = { initialRouteName: 'sign-in' };

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
