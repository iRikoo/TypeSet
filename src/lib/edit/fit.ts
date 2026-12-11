export const MAX_GROWTH = 1.2
export const MIN_SHRINK = 0.7
export const OVERLAP_WARNING = 'Text may overlap neighbouring words.'

/**
 * Replacement may be up to 20% wider than the original word; past that the font shrinks,
 * down to 70% of the original size. Below that it stays at 70% and reports overflow.
 */
export function fitFontSize(
  textWidthAt1pt: number,
  originalWidth: number,
  originalSize: number,
): { size: number; overflow: boolean } {
  const round = (n: number) => Math.round(n * 100) / 100
  const allowed = originalWidth * MAX_GROWTH
  if (textWidthAt1pt <= 0 || textWidthAt1pt * originalSize <= allowed) return { size: originalSize, overflow: false }
  const shrunk = allowed / textWidthAt1pt
  const min = originalSize * MIN_SHRINK
  if (shrunk >= min) return { size: Math.floor(shrunk * 100) / 100, overflow: false }
  return { size: round(min), overflow: true }
}
