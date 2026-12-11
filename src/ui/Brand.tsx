import { Text, View } from 'react-native';

import { t } from '@/i18n';

import { useTheme } from './theme';
import { brand } from './tokens';

/** Rounded magenta square with a white "M" (drawn with Views/Text, no image asset). */
export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        backgroundColor: brand.magentaDark,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: -size * 0.3,
          right: -size * 0.3,
          width: size * 0.8,
          height: size * 0.8,
          borderRadius: size * 0.4,
          backgroundColor: 'rgba(255,255,255,0.16)',
        }}
      />
      <Text
        allowFontScaling={false}
        style={{
          color: '#FFFFFF',
          fontSize: size * 0.56,
          fontWeight: '700',
          includeFontPadding: false,
        }}
      >
        M
      </Text>
    </View>
  );
}

/** BrandMark + "MoMent" with the small "TOPLANTI ASİSTANI" line. */
export function Wordmark({ size = 36 }: { size?: number }) {
  const th = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${t.app.name} ${t.app.tagline}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: th.space.sm }}
    >
      <BrandMark size={size} />
      <View>
        <Text
          style={[th.typography.heading, { color: th.colors.text, lineHeight: 22 }]}
          numberOfLines={1}
        >
          {t.app.name}
        </Text>
        <Text
          style={{
            color: th.colors.textMuted,
            fontSize: 9,
            lineHeight: 12,
            letterSpacing: 1.4,
            fontWeight: '600',
          }}
          numberOfLines={1}
        >
          {t.app.tagline}
        </Text>
      </View>
    </View>
  );
}
