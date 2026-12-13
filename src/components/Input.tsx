import { useState } from 'react';
import {
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Icon, type IconName } from '@/icons';
import {
  colors,
  fonts,
  hardShadowSm,
  noShadow,
  panelBorder,
  typography,
} from '@/theme';

type InputProps = TextInputProps & {
  label?: string;
  /** Remix icon shown inside the field, on the left. */
  icon?: IconName;
  /** Render an eye toggle and treat the field as a password. */
  secure?: boolean;
  /** Field-level error message (rendered under the field). */
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * Comic input: 2px ink border, white fill, hard shadow on focus.
 */
export function Input({
  label,
  icon,
  secure = false,
  error,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);

  return (
    <View style={containerStyle}>
      {label ? <Text style={[typography.label, { marginBottom: 6 }]}>{label}</Text> : null}
      <View
        style={[
          panelBorder,
          /* Avoid toggling native elevation dynamically on Android during focus */
          Platform.OS === 'android' ? noShadow : focused ? hardShadowSm : noShadow,
          {
            backgroundColor: focused ? colors.panel : colors.paper,
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 12,
            minHeight: 48,
            opacity: rest.editable === false ? 0.6 : 1,
          },
        ]}>
        {icon ? <Icon name={icon} size={18} color={focused ? colors.ink : colors.inkSoft} /> : null}
        {/* `rest` spreads FIRST so callers can never clobber the composed
            focus handlers or password masking below. */}
        <TextInput
          importantForAutofill="no"
          {...rest}
          style={[
            {
              flex: 1,
              minWidth: 0,
              fontFamily: fonts.regular,
              fontSize: 14,
              color: colors.ink,
              paddingVertical: 12,
              marginLeft: icon ? 10 : 0,
            },
            style,
          ]}
          placeholderTextColor={colors.inkFaint}
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={10}
            onPress={() => setHidden((v) => !v)}>
            <Icon name={hidden ? 'eye-line' : 'eye-off-line'} size={18} color={colors.inkSoft} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View
          style={[
            panelBorder,
            {
              backgroundColor: colors.errorFill,
              marginTop: 8,
              paddingHorizontal: 10,
              paddingVertical: 8,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            },
          ]}>
          <Icon name="information-line" size={16} />
          <Text style={[typography.caption, { color: colors.ink, flex: 1 }]}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}