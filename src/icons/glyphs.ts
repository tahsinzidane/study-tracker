/**
 * Remix Icon glyph codepoints used across the app.
 *
 * Extracted from `remixicon/fonts/remixicon.glyph.json` (Apache-2.0).
 * The font itself is loaded in `src/app/_layout.tsx` via `expo-font`.
 */
export const glyphs = {
  // Navigation — tabs
  'home-5-line': 'EE1F',
  'home-5-fill': 'EE1E',
  'list-check-2': 'EEB9',
  'checkbox-line': 'EB85',
  'checkbox-fill': 'EB82',
  'focus-3-line': 'ED4C',
  'focus-3-fill': 'ED4B',
  // Lobby — classroom / group-study tab (Block 3)
  'group-2-line': 'EDE1',
  'group-2-fill': 'EDE0',
  'presentation-line': 'F350',
  'presentation-fill': 'F34F',
  // Header / overflow menu
  'more-2-fill': 'EF76',
  'more-2-line': 'EF77',
  'user-3-line': 'F256',
  'user-3-fill': 'F255',
  'settings-4-line': 'F0E8',
  'settings-5-line': 'F0EA',
  'logout-box-r-line': 'EEDA',
  // Auth inputs
  'mail-line': 'EEF6',
  'lock-line': 'EECE',
  'eye-line': 'ECB5',
  'eye-off-line': 'ECB7',
  'login-box-line': 'EED4',
  // Actions / misc
  'arrow-right-line': 'EA6C',
  'arrow-left-line': 'EA60',
  'arrow-up-s-line': 'EA78',
  'arrow-down-s-line': 'EA4E',
  'close-line': 'EB99',
  'check-line': 'EB7B',
  'add-line': 'EA13',
  'delete-bin-line': 'EC2A',
  'edit-line': 'EC86',
  'refresh-line': 'F064',
  'search-line': 'F0D1',
  // Content
  'book-line': 'EAD7',
  'time-line': 'F20F',
  'time-fill': 'F20E',
  'calendar-line': 'EB27',
  'trophy-line': 'F22F',
  'notification-3-line': 'EF94',
  'shield-check-line': 'F100',
  'information-line': 'EE59',
  'sparkling-line': 'F36D',
  'play-line': 'F00B',
  'pause-line': 'EFD8',
  'fullscreen-line': 'ED9C',
  'fullscreen-exit-line': 'ED9A',
  'user-smile-line': 'F274',
} as const;

export type IconName = keyof typeof glyphs;
