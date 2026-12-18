import { useState } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/icons';
import { colors, hardShadowSm, noShadow, panelBorder } from '@/theme';

type IconButtonProps = {
  icon: IconName;
  /** Required accessibility label (screen-reader name). */
  label: string;
  onPress?: () => void;
  /** Icon size in dp — the button box is icon + 16. Defaults to 20. */
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Square comic icon button — 2px ink border, hard shadow that collapses on
 * press (same "click" feel as Button / MangaPill).
 */
export function IconButton({
  icon,
  label,
  onPress,
  size = 20,
  disabled = false,
  style,
}: IconButtonProps) {
  const [pressed, setPressed] = useState(false);
  const isDisabled = disabled || !onPress;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        panelBorder,
        pressed ? noShadow : hardShadowSm,
        {
          backgroundColor: colors.panel,
          width: size + 16,
          height: size + 16,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: isDisabled ? 0.45 : 1,
          transform: pressed ? [{ translateX: 2 }, { translateY: 2 }] : [],
        },
        style,
      ]}>
      <Icon name={icon} size={size} />
    </Pressable>
  );
}
