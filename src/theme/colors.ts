/**
 * Manga / comic design palette — strict black & white.
 * No gradients, no colorful accents. Ever.
 */
export const colors = {
  /** Off-white paper background. */
  paper: '#F8F6F1',
  /** Pure white for card / input fills (panel contrast). */
  panel: '#FFFFFF',
  /** Deep ink black — text, borders, shadows. */
  ink: '#0D0D0D',
  /** Secondary ink — supporting text. */
  inkSoft: '#4A4A4A',
  /** Muted ink — placeholders, inactive tabs. */
  inkFaint: '#8C8A84',
  /** Slightly darker paper — pressed states, dividers. */
  paperPressed: '#EDEAE3',
  /** Error banner fill (still paper-toned, no color). */
  errorFill: '#FFFFFF',
} as const;

export type ColorName = keyof typeof colors;
