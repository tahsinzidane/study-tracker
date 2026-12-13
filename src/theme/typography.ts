import type { TextStyle } from 'react-native';

import { colors } from './colors';

/**
 * Space Mono — bold, geometric monospace with a comic/retro feel.
 * Loaded in the root layout via `useFonts`.
 */
export const fonts = {
  regular: 'SpaceMono_400Regular',
  bold: 'SpaceMono_700Bold',
  /** Remix Icon font (loaded from node_modules/remixicon). */
  icon: 'remixicon',
} as const;

export const typography = {
  /** Screen / panel titles: big, bold, uppercase. */
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.ink,
  } satisfies TextStyle,
  /** Section headings inside cards. */
  heading: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.ink,
  } satisfies TextStyle,
  /** Small uppercase labels above inputs / on badges. */
  label: {
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.ink,
  } satisfies TextStyle,
  /** Default body copy. */
  body: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  } satisfies TextStyle,
  /** Muted body copy. */
  bodySoft: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.inkSoft,
  } satisfies TextStyle,
  /** Button text. */
  button: {
    fontFamily: fonts.bold,
    fontSize: 14,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.ink,
  } satisfies TextStyle,
  /** Tiny captions / footnotes. */
  caption: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.inkSoft,
  } satisfies TextStyle,
  /** Big numeric display (streaks, scores). */
  display: {
    fontFamily: fonts.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
    color: colors.ink,
  } satisfies TextStyle,
} as const;

export type TypographyName = keyof typeof typography;
