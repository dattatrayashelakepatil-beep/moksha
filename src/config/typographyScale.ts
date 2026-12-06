/**
 * MOKSHA X — Golden Ratio (1.618) Typography Scale & Gold/Ivory Color Tokens
 *
 * Strictly two font families across the entire website:
 * - Display / Headings / Titles / Prominent Labels: Cinzel
 * - Body / Descriptions / Navigation / Functional UI / Metadata: Manrope
 */

export const GOLDEN_RATIO = 1.618

export const TYPOGRAPHY_COLORS = {
  champagneGold: '#E8C98D',
  warmIvory: '#FFF0D6',
  mutedChampagne: '#D8C5A5',
} as const

export interface TypeScaleLevel {
  id: 'meta' | 'body' | 'secondaryHeading' | 'sectionHeading' | 'majorHeading' | 'heroDisplay'
  fontFamily: 'Cinzel' | 'Manrope'
  desktopPx: number
  mobilePx: number
  clampCss: string
  lineHeight: number
}

export const GOLDEN_TYPE_SCALE: readonly TypeScaleLevel[] = [
  {
    id: 'meta',
    fontFamily: 'Manrope',
    desktopPx: 10,
    mobilePx: 10,
    clampCss: 'clamp(0.625rem, 0.6rem + 0.08vw, 0.6875rem)',
    lineHeight: 1.4,
  },
  {
    id: 'body',
    fontFamily: 'Manrope',
    desktopPx: 16,
    mobilePx: 15,
    clampCss: 'clamp(0.9375rem, 0.91rem + 0.14vw, 1rem)',
    lineHeight: 1.68,
  },
  {
    id: 'secondaryHeading',
    fontFamily: 'Cinzel',
    desktopPx: 26,
    mobilePx: 20,
    clampCss: 'clamp(1.25rem, 1.08rem + 0.65vw, 1.625rem)',
    lineHeight: 1.24,
  },
  {
    id: 'sectionHeading',
    fontFamily: 'Cinzel',
    desktopPx: 42,
    mobilePx: 28,
    clampCss: 'clamp(1.75rem, 1.38rem + 1.55vw, 2.625rem)',
    lineHeight: 1.14,
  },
  {
    id: 'majorHeading',
    fontFamily: 'Cinzel',
    desktopPx: 68,
    mobilePx: 38,
    clampCss: 'clamp(2.375rem, 1.55rem + 3.0vw, 4.25rem)',
    lineHeight: 1.08,
  },
  {
    id: 'heroDisplay',
    fontFamily: 'Cinzel',
    desktopPx: 110,
    mobilePx: 46,
    clampCss: 'clamp(2.875rem, 1.45rem + 5.6vw, 6.875rem)',
    lineHeight: 1.0,
  },
] as const

export function computeAdjacentScaleRatios(
  scale: readonly TypeScaleLevel[] = GOLDEN_TYPE_SCALE
): number[] {
  const ratios: number[] = []
  for (let i = 1; i < scale.length; i++) {
    ratios.push(scale[i].desktopPx / scale[i - 1].desktopPx)
  }
  return ratios
}
