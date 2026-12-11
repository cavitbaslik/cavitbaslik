import { useColorScheme } from 'react-native';
import { create } from 'zustand';

import { expoSettingsFs, loadSettings, saveSettings } from '@/lib/settingsStore';
import { getTheme, type Theme, type ThemeName } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeState {
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  preference: 'system',
  setPreference: (preference) => {
    set({ preference });
    saveSettings(expoSettingsFs, { theme: preference });
  },
}));

/** Reads the saved preference (sync, never throws); call once before first render. */
export function hydrateTheme(): void {
  useThemeStore.setState({ preference: loadSettings(expoSettingsFs).theme });
}

export function resolveThemeName(
  pref: ThemePreference,
  system: string | null | undefined,
): ThemeName {
  if (pref === 'system') return system === 'dark' ? 'dark' : 'light';
  return pref;
}

export function useTheme(): Theme {
  const pref = useThemeStore((s) => s.preference);
  const system = useColorScheme();
  return getTheme(resolveThemeName(pref, system));
}
