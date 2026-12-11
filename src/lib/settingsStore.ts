// Tiny persistent settings: documentDirectory/settings.json. Never throws (falls back to defaults).

export type ThemePref = 'system' | 'light' | 'dark';
export interface AppSettings {
  theme: ThemePref;
}
export const DEFAULT_SETTINGS: AppSettings = { theme: 'system' };

/** Minimal sync file access so the logic is testable with a fake. */
export interface SettingsFs {
  read(): string | null;
  write(text: string): void;
}

export function parseSettings(text: string | null): AppSettings {
  if (!text) return { ...DEFAULT_SETTINGS };
  try {
    const raw = JSON.parse(text) as Partial<AppSettings> | null;
    const theme = raw?.theme;
    return {
      theme: theme === 'light' || theme === 'dark' || theme === 'system' ? theme : 'system',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function loadSettings(fs: SettingsFs): AppSettings {
  try {
    return parseSettings(fs.read());
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Merges `patch` into the stored settings; returns false when writing failed. */
export function saveSettings(fs: SettingsFs, patch: Partial<AppSettings>): boolean {
  try {
    fs.write(JSON.stringify({ ...loadSettings(fs), ...patch }));
    return true;
  } catch {
    return false;
  }
}

// Lazy require keeps the native module out of module-load (UI tests, cold start).
function settingsFile() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  return new File(Paths.document, 'settings.json');
}

export const expoSettingsFs: SettingsFs = {
  read() {
    const f = settingsFile();
    return f.exists ? f.textSync() : null;
  },
  write(text) {
    const f = settingsFile();
    if (!f.exists) f.create({ intermediates: true });
    f.writeSync(text);
  },
};
