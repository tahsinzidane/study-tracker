/**
 * Manga / comic design palette — strict black & white.
 * No gradients, no colorful accents. Ever.
 * Sole exception: `highlighter` (Block 3) — student highlighter-yellow
 * used only to mark the next/upcoming daily-routine item.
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
  /** Highlighter yellow — next routine item only (Block 3). Ink text/border unchanged. */
  highlighter: '#FEF08A',
} as const;

export type ColorName = keyof typeof colors;
