import { Platform, type ViewStyle } from 'react-native';

import { colors } from './colors';

/**
 * Hard, zero-blur offset shadows — the signature comic/manga look.
 *
 * - iOS / web: exact `shadowOffset: { width: 3, height: 3 }`,
 *   `shadowOpacity: 1`, `shadowRadius: 0`.
 * - Android: `elevation` is the platform's only native shadow primitive and
 *   cannot express a zero-blur offset shadow, so it is approximated with a
 *   small elevation value.
 */
export const hardShadow = Platform.select<ViewStyle>({
  ios: {
    shadowColor: colors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  android: {
    elevation: 4,
  },
  default: {
    // react-native-web renders shadow* as box-shadow.
    shadowColor: colors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
}) as ViewStyle;

/** Smaller variant (inputs, menu rows). */
export const hardShadowSm = Platform.select<ViewStyle>({
  ios: {
    shadowColor: colors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  android: {
    elevation: 3,
  },
  default: {
    shadowColor: colors.ink,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
}) as ViewStyle;

/** The "pressed" state: element sinks into its own shadow. */
export const noShadow = Platform.select<ViewStyle>({
  ios: { shadowOpacity: 0, shadowRadius: 0 },
  android: { elevation: 0 },
  default: { shadowOpacity: 0 },
}) as ViewStyle;

export const borderWidth = 2;
export const borderColor = colors.ink;

/** Standard crisp comic panel border. */
export const panelBorder = {
  borderWidth,
  borderColor,
} as const;
