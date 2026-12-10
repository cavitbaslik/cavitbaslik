import { useColorScheme } from 'react-native';
import { create } from 'zustand';

import { getTheme, type Theme, type ThemeName } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeState {
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
}

// TODO: persist the preference (kv table / secure store) in a later phase.
export const useThemeStore = create<ThemeState>((set) => ({
  preference: 'system',
  setPreference: (preference) => set({ preference }),
}));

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
