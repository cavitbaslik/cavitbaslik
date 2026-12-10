import { resolveThemeName } from './theme';

it('resolves theme preference against the system scheme', () => {
  expect(resolveThemeName('system', 'dark')).toBe('dark');
  expect(resolveThemeName('system', null)).toBe('light');
  expect(resolveThemeName('light', 'dark')).toBe('light');
  expect(resolveThemeName('dark', 'light')).toBe('dark');
});
