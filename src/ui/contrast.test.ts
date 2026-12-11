import { blend, contrastRatio } from './contrast';
import { brand, dark, light, type Palette } from './tokens';

it('computes WCAG ratios', () => {
  expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
  expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
});

describe.each([
  ['light', light],
  ['dark', dark],
] as [string, Palette][])('%s palette contrast >= 4.5', (_n, p) => {
  const pairs: [string, string, string][] = [
    ['text/bg', p.text, p.bg],
    ['text/surface', p.text, p.surface],
    ['text/tabBar', p.text, p.tabBar],
    ['muted/bg', p.textMuted, p.bg],
    ['muted/surface', p.textMuted, p.surface],
    ['muted/surfaceAlt', p.textMuted, p.surfaceAlt],
    ['accent/bg', p.accent, p.bg],
    ['accent/surface', p.accent, p.surface],
    ['accent/accentSoft', p.accent, p.accentSoft],
    ['text/accentSoft', p.text, p.accentSoft],
    ['onAccent/accentPressed', p.textOnAccent, p.accentPressed],
  ];
  it.each(pairs)('%s', (_l, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(['success', 'warning', 'danger', 'info'] as const)(
    'badge tone %s on tinted surface',
    (k) => {
      expect(contrastRatio(p[k], blend(p[k], p.surface, 0.14))).toBeGreaterThanOrEqual(4.5);
    },
  );
});

it('hero (white on magenta) and tab bar active tint are readable', () => {
  expect(contrastRatio('#FFFFFF', brand.magentaDark)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(light.accent, light.tabBar)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(dark.accent, dark.tabBar)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(dark.textMuted, dark.tabBar)).toBeGreaterThanOrEqual(4.5);
});
