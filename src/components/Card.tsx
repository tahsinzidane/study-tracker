import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, hardShadow, panelBorder } from '@/theme';

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Fill with pure white instead of paper. */
  white?: boolean;
};

/**
 * Comic panel: 2px ink border + hard zero-blur offset shadow.
 */
export function Card({ children, style, white = false }: CardProps) {
  return (
    <View
      style={[
        panelBorder,
        hardShadow,
        {
          backgroundColor: white ? colors.panel : colors.paper,
          padding: 16,
        },
        style,
      ]}>
      {children}
    </View>
  );
}
