import { View, Text } from 'react-native';

import { Icon } from '@/icons';
import { colors, hardShadowSm, panelBorder, typography } from '@/theme';

type StreakBadgeProps = {
  /** Consecutive study days. */
  count: number;
};

/**
 * Small daily-streak pill — trophy glyph + count, 2px border, hard shadow.
 */
export function StreakBadge({ count }: StreakBadgeProps) {
  return (
    <View
      accessibilityLabel={`${count} day streak`}
      style={[
        panelBorder,
        hardShadowSm,
        {
          backgroundColor: colors.panel,
          borderRadius: 999,
          paddingVertical: 6,
          paddingHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
        },
      ]}>
      <Icon name="trophy-line" size={14} />
      <Text style={[typography.label, { letterSpacing: 1 }]}>
        {count} DAY{count === 1 ? '' : 'S'}
      </Text>
    </View>
  );
}
