import { View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, hardShadowSm, panelBorder } from '@/theme';

type ProgressBarProps = {
  /** 0–100 (values outside are clamped). */
  percent: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Black-and-white comic progress track: 2px ink border, hard shadow,
 * solid ink fill. Reused by Home (Block 2), Todos (Block 3) and Lobby (Block 4).
 */
export function ProgressBar({ percent, height = 22, style }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      style={[
        panelBorder,
        hardShadowSm,
        {
          backgroundColor: colors.panel,
          height,
          padding: 3,
          overflow: 'hidden',
        },
        style,
      ]}>
      <View
        style={{
          width: `${clamped}%`,
          height: '100%',
          backgroundColor: colors.ink,
        }}
      />
    </View>
  );
}
