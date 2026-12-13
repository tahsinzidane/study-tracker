import { View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

type HalftoneViewProps = {
  rows?: number;
  cols?: number;
  dotSize?: number;
  gap?: number;
  color?: string;
  opacity?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Halftone dot-pattern accent — pure views, no images, no gradients.
 * Used as a comic-style texture block behind titles and inside cards.
 */
export function HalftoneView({
  rows = 4,
  cols = 6,
  dotSize = 4,
  gap = 6,
  color = colors.ink,
  opacity = 0.18,
  style,
}: HalftoneViewProps) {
  const dots = Array.from({ length: rows * cols }, (_, i) => i);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      pointerEvents="none"
      style={[{ flexDirection: 'row', flexWrap: 'wrap', width: cols * (dotSize + gap), opacity }, style]}>
      {dots.map((i) => (
        <View
          key={i}
          style={{
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            backgroundColor: color,
            marginRight: gap,
            marginBottom: gap,
          }}
        />
      ))}
    </View>
  );
}
