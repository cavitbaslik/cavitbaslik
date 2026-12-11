import { loadSettings, parseSettings, saveSettings, type SettingsFs } from './settingsStore';

const fakeFs = (initial: string | null = null) => {
  const fs = {
    data: initial,
    read: () => fs.data,
    write: (x: string) => {
      fs.data = x;
    },
  };
  return fs satisfies SettingsFs;
};

it('falls back to defaults on missing, corrupt or invalid data', () => {
  expect(parseSettings(null).theme).toBe('system');
  expect(parseSettings('{bad').theme).toBe('system');
  expect(parseSettings('{"theme":"neon"}').theme).toBe('system');
  expect(
    loadSettings({
      read: () => {
        throw new Error('io');
      },
      write: () => undefined,
    }).theme,
  ).toBe('system');
});

it('round-trips the theme and survives write errors', () => {
  const fs = fakeFs();
  expect(saveSettings(fs, { theme: 'dark' })).toBe(true);
  expect(loadSettings(fs).theme).toBe('dark');
  expect(
    saveSettings(
      {
        read: () => null,
        write: () => {
          throw new Error('ro');
        },
      },
      { theme: 'light' },
    ),
  ).toBe(false);
});
