import type { FixTextEdit, Rect } from '../types'

/**
 * The area whose glyphs a Fix Text edit removes. It stops just below the baseline, so an underline
 * (vector line or "____" characters) running under the word survives. Descenders of the word itself
 * are still removed, because a glyph goes when its box overlaps the area.
 */
export function redactionRect(e: Pick<FixTextEdit, 'rect' | 'baseline' | 'size' | 'originalSize'>): Rect {
  const size = e.originalSize ?? e.size
  const bottom = Math.min(e.rect.y + e.rect.h, e.baseline + size * 0.05)
  const top = Math.min(e.rect.y, bottom - size * 0.5)
  return { x: e.rect.x, y: top, w: e.rect.w, h: bottom - top }
}

export type FixArea = Pick<FixTextEdit, 'rect' | 'baseline' | 'size' | 'originalSize'>

/** An underscore that redaction removed by accident and that must be drawn back. */
export type RestoredGlyph = { x: number; y: number; size: number; fontName: string; color: [number, number, number] }

type MuPDF = typeof import('mupdf')
type MuPage = import('mupdf').PDFPage
export type MuColor = [number] | [number, number, number] | [number, number, number, number]

export function toRgb(c: MuColor): [number, number, number] {
  if (c.length === 1) return [c[0], c[0], c[0]]
  if (c.length === 3) return [c[0], c[1], c[2]]
  const [C, M, Y, K] = c
  return [(1 - C) * (1 - K), (1 - M) * (1 - K), (1 - Y) * (1 - K)]
}

function underscores(page: MuPage): Array<RestoredGlyph & { box: [number, number, number, number] }> {
  const out: Array<RestoredGlyph & { box: [number, number, number, number] }> = []
  const st = page.toStructuredText('preserve-whitespace')
  st.walk({
    onChar(c, origin, font, size, quad, color) {
      if (c !== '_') return
      const xs = [quad[0], quad[2], quad[4], quad[6]]
      const ys = [quad[1], quad[3], quad[5], quad[7]]
      out.push({
        x: origin[0], y: origin[1], size, fontName: font.getName(), color: toRgb(color as MuColor),
        box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      })
    },
  })
  st.destroy()
  return out
}

/**
 * Redact every Fix Text edit on `page`. A glyph goes when its box overlaps the area, and an underscore's box
 * is a full line tall, so underscores a name was typed on get swept away with it. Those are reported back
 * so they can be redrawn where they were.
 */
export function redactPage(
  mupdf: MuPDF,
  page: MuPage,
  fixes: FixArea[],
): RestoredGlyph[] {
  const areas = fixes.map(redactionRect)
  const overlaps = (b: [number, number, number, number]) =>
    areas.some((r) => b[0] < r.x + r.w && b[2] > r.x && b[1] < r.y + r.h && b[3] > r.y)
  const before = underscores(page).filter((u) => overlaps(u.box))
  for (const r of areas) page.createAnnotation('Redact').setRect([r.x, r.y, r.x + r.w, r.y + r.h])
  page.applyRedactions(false, mupdf.PDFPage.REDACT_IMAGE_NONE, mupdf.PDFPage.REDACT_LINE_ART_NONE, mupdf.PDFPage.REDACT_TEXT_REMOVE)
  if (!before.length) return []
  const key = (u: { x: number; y: number }) => `${u.x.toFixed(1)},${u.y.toFixed(1)}`
  const kept = new Set(underscores(page).map(key))
  return before.filter((u) => !kept.has(key(u))).map(({ box: _box, ...g }) => g)
}
