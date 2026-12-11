// MoMent design tokens. Dependency-free; consumed by RN components via useTheme().

export type ThemeName = 'light' | 'dark';

export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textOnAccent: string;
  accent: string;
  accentPressed: string;
  accentSoft: string; // tinted background for chips / selected rows
  gradient: readonly [string, string];
  success: string;
  warning: string;
  danger: string;
  info: string;
  overlay: string;
  tabBar: string;
  recording: string;
}

export const brand = {
  magentaDark: '#C2185B',
  pink: '#E91E63',
  gradient: ['#C2185B', '#E91E63'] as const,
} as const;

export const light: Palette = {
  bg: '#FAF7F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F3EDF1',
  border: '#E6DCE2',
  text: '#1D1419',
  textMuted: '#6B5C65', // contrast >= 4.5 on bg
  textOnAccent: '#FFFFFF',
  accent: brand.magentaDark,
  accentPressed: '#A0134A',
  accentSoft: '#FCE4EC',
  gradient: brand.gradient,
  success: '#256B29',
  warning: '#8F5400',
  danger: '#C62828',
  info: '#1565C0',
  overlay: 'rgba(20,10,16,0.5)',
  tabBar: '#FFFFFF',
  recording: '#E91E63',
};

export const dark: Palette = {
  bg: '#140D11',
  surface: '#1E1419',
  surfaceAlt: '#2A1C23',
  border: '#3A2A33',
  text: '#F6EEF2',
  textMuted: '#B8A6B0',
  textOnAccent: '#FFFFFF',
  accent: '#F06292', // lighter pink for contrast on dark
  accentPressed: brand.magentaDark,
  accentSoft: '#3B1827',
  gradient: brand.gradient,
  success: '#66BB6A',
  warning: '#FFB74D',
  danger: '#FF6B68',
  info: '#64B5F6',
  overlay: 'rgba(0,0,0,0.65)',
  tabBar: '#1E1419',
  recording: '#FF4081',
};

export const palettes: Record<ThemeName, Palette> = { light, dark };

/** 4-pt grid. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

/** Minimum touch target (iOS HIG 44 pt, Android 48 dp). */
export const touch = {
  min: 44,
  comfortable: 48,
  recordButton: 88,
  recordButtonCompact: 56,
} as const;

export const layout = {
  screenPadding: space.lg,
  tabBarHeight: 64, // excludes safe-area bottom inset
  playerHeight: 72,
  maxContentWidth: 640,
} as const;

const systemFallback = 'System';
export const fonts = {
  // Poppins is bundled via expo-font; falls back to the system font if not loaded.
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
  fallback: systemFallback,
} as const;

export interface TextStyleToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700';
  letterSpacing?: number;
}

export const typography: Record<
  'display' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'caption' | 'label' | 'timer',
  TextStyleToken
> = {
  display: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 28, fontWeight: '600' },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, fontWeight: '500' },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, fontWeight: '400' },
  label: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  timer: {
    fontFamily: fonts.bold,
    fontSize: 44,
    lineHeight: 52,
    fontWeight: '700',
    letterSpacing: 1,
  },
};

/** Cross-platform shadows (iOS shadow* + Android elevation). */
export const shadow = {
  none: {
    shadowColor: '#000',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  card: {
    shadowColor: '#3A0A20',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  raised: {
    shadowColor: '#3A0A20',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  record: {
    shadowColor: '#E91E63',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
} as const;

export const motion = { fast: 120, base: 200, slow: 320 } as const;

export const icons = { sm: 18, md: 24, lg: 28 } as const;

export interface Theme {
  name: ThemeName;
  colors: Palette;
  space: typeof space;
  radius: typeof radius;
  typography: typeof typography;
  shadow: typeof shadow;
  touch: typeof touch;
  layout: typeof layout;
}

export function getTheme(name: ThemeName): Theme {
  return { name, colors: palettes[name], space, radius, typography, shadow, touch, layout };
}
