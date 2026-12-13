import { Text, type StyleProp, type TextStyle } from 'react-native';

import { colors, fonts } from '@/theme';

import { glyphs, type IconName } from './glyphs';

export type { IconName };

type IconProps = {
  name: IconName;
  /** Font size in dp (icon glyphs are square). Defaults to 20. */
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
};

/**
 * Remix Icon renderer — draws from the `remixicon` TTF loaded via `expo-font`.
 * Consistent 24×24 grid, so `size` maps directly to the glyph box.
 */
export function Icon({ name, size = 20, color = colors.ink, style }: IconProps) {
  const codePoint = glyphs[name];
  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no"
      allowFontScaling={false}
      style={[
        {
          fontFamily: fonts.icon,
          fontSize: size,
          lineHeight: Math.round(size * 1.2),
          color,
          includeFontPadding: false,
        },
        style,
      ]}>
      {String.fromCodePoint(parseInt(codePoint, 16))}
    </Text>
  );
}
