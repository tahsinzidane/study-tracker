import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Icon, type IconName } from '@/icons';
import { colors, hardShadow, noShadow, panelBorder, typography } from '@/theme';

type ButtonVariant = 'primary' | 'secondary';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Manga button — hard shadow that collapses on press (comic "click").
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
}: ButtonProps) {
  const [pressed, setPressed] = useState(false);
  const isDisabled = disabled || loading;
  const primary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        panelBorder,
        pressed ? noShadow : hardShadow,
        {
          backgroundColor: primary ? colors.ink : colors.panel,
          paddingVertical: 14,
          paddingHorizontal: 20,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          opacity: isDisabled ? 0.45 : 1,
          transform: pressed ? [{ translateX: 3 }, { translateY: 3 }] : [],
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={primary ? colors.paper : colors.ink} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {icon ? <Icon name={icon} size={18} color={primary ? colors.paper : colors.ink} /> : null}
          <Text style={[typography.button, { color: primary ? colors.paper : colors.ink }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
