import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { Icon } from '@/icons';
import { colors, hardShadow, noShadow, panelBorder, typography } from '@/theme';

type FixedAddButtonProps = {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
};

/**
 * Pinned add button (Block 3): absolutely positioned bottom-right and
 * rendered outside the scroll container, so adding many items can never
 * push it off-screen. Comic press-sink like `Button`.
 */
export function FixedAddButton({ label, accessibilityLabel, onPress }: FixedAddButtonProps) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        panelBorder,
        pressed ? noShadow : hardShadow,
        {
          position: 'absolute',
          right: 16,
          bottom: 16,
          zIndex: 10,
          elevation: 8,
          backgroundColor: colors.ink,
          paddingVertical: 14,
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          transform: pressed ? [{ translateX: 3 }, { translateY: 3 }] : [],
        },
      ]}>
      <Icon name="add-line" size={18} color={colors.paper} />
      <Text style={[typography.button, { color: colors.paper }]}>{label}</Text>
    </Pressable>
  );
}
