import { useState } from 'react';
import { Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/icons';
import { colors, hardShadowSm, noShadow, panelBorder, typography } from '@/theme';

type MangaPillProps = {
  label: string;
  /** Full text announced by screen readers when the visible label is truncated. */
  accessibilityLabel?: string;
  /** Selected pills invert to a solid ink fill with paper text. */
  selected?: boolean;
  onPress?: () => void;
  /** Optional long-press action (e.g. delete subject). */
  onLongPress?: () => void;
  /** Long-press delay in ms. Defaults to 400. */
  delayLongPress?: number;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
};

/**
 * Manga pill chip — 2px ink border, hard shadow that collapses on press.
 * Selected state = solid ink-black fill, paper-white text (comic inversion).
 */
export function MangaPill({
  label,
  accessibilityLabel,
  selected = false,
  onPress,
  onLongPress,
  delayLongPress = 400,
  icon,
  style,
}: MangaPillProps) {
  const [pressed, setPressed] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={onLongPress ? 'Long press to delete' : undefined}
      disabled={!onPress && !onLongPress}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={onLongPress ? delayLongPress : undefined}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        panelBorder,
        pressed ? noShadow : hardShadowSm,
        {
          backgroundColor: selected ? colors.ink : colors.panel,
          paddingVertical: 8,
          paddingHorizontal: 14,
          borderRadius: 999,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          transform: pressed ? [{ translateX: 2 }, { translateY: 2 }] : [],
        },
        style,
      ]}>
      {icon ? (
        <Icon name={icon} size={14} color={selected ? colors.paper : colors.ink} />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          typography.label,
          { color: selected ? colors.paper : colors.ink, letterSpacing: 1 },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}
