import type { PDFDocument as MuDoc, PDFPage as MuPage } from 'mupdf'
import type { EraseArea, PageInfo, Rect, Word } from '../types'
import { loadMupdf } from './mupdf'
import { findRemovables, type Removable } from './removables'
import { redactPage, toRgb, type FixArea, type MuColor, type RestoredGlyph } from './redact'

let current: MuDoc | null = null
let currentBytes: Uint8Array | null = null

export function pageInfoOf(page: MuPage): PageInfo {
  const [x0, y0, x1, y1] = page.getBounds()
  const obj = page.getObject()
  const rotObj = obj.getInheritable('Rotate')
  const raw = rotObj.isNumber() ? rotObj.asNumber() : 0
  const rotation = ((((Math.round(raw / 90) * 90) % 360) + 360) % 360) as PageInfo['rotation']
  let box = obj.getInheritable('CropBox')
  if (!box.isArray()) box = obj.getInheritable('MediaBox')
  const n = box.isArray() ? [0, 1, 2, 3].map((i) => box.get(i).asNumber()) : [0, 0, 612, 792]
  return {
    width: x1 - x0,
    height: y1 - y0,
    rotation,
    mediaWidth: Math.abs(n[2] - n[0]),
    mediaHeight: Math.abs(n[3] - n[1]),
    cropX: Math.min(n[0], n[2]),
    cropY: Math.min(n[1], n[3]),
  }
}

export async function openPdf(
  bytes: Uint8Array,
): Promise<{ ok: true; pages: PageInfo[] } | { ok: false; reason: 'encrypted' | 'invalid' }> {
  const mupdf = await loadMupdf()
  current?.destroy()
  current = null
  let doc: MuDoc
  try {
    const opened = mupdf.Document.openDocument(bytes, 'application/pdf')
    const pdf = opened.asPDF()
    if (!pdf) return { ok: false, reason: 'invalid' }
    doc = pdf
  } catch {
    return { ok: false, reason: 'invalid' }
  }
  if (doc.needsPassword()) {
    doc.destroy()
    return { ok: false, reason: 'encrypted' }
  }
  try {
    const count = doc.countPages()
    if (count === 0) throw new Error('no pages')
    const pages: PageInfo[] = []
    for (let i = 0; i < count; i++) {
      const page = doc.loadPage(i)
      pages.push(pageInfoOf(page))
      page.destroy()
    }
    current = doc
    currentBytes = bytes
    return { ok: true, pages }
  } catch {
    doc.destroy()
    return { ok: false, reason: 'invalid' }
  }
}

function requireDoc(): MuDoc {
  if (!current) throw new Error('No document is open')
  return current
}

/**
 * Render a page. With `fixes`, it renders a redacted copy, so the preview shows exactly what Download
 * will produce: old words gone, lines and shading under them intact.
 */
export async function renderPage(
  index: number,
  scale: number,
  fixes: FixArea[] = [],
  erases: EraseArea[] = [],
): Promise<{ width: number; height: number; rgba: Uint8ClampedArray; restored: RestoredGlyph[] }> {
  const mupdf = await loadMupdf()
  let scratch: MuDoc | null = null
  let restored: RestoredGlyph[] = []
  let page: MuPage
  if ((fixes.length || erases.length) && currentBytes) {
    scratch = new mupdf.PDFDocument(currentBytes)
    page = scratch.loadPage(index)
    restored = redactPage(mupdf, page, fixes, erases)
  } else {
    page = requireDoc().loadPage(index)
  }
  try {
    // Opaque render on white: avoids premultiplied alpha, which canvas ImageData can't take.
    const pix = page.toPixmap(mupdf.Matrix.scale(scale, scale), mupdf.ColorSpace.DeviceRGB, false, true)
    const width = pix.getWidth()
    const height = pix.getHeight()
    const stride = pix.getStride()
    const n = pix.getNumberOfComponents()
    const src = pix.getPixels()
    const rgba = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y++) {
      let s = y * stride
      let d = y * width * 4
      for (let x = 0; x < width; x++, s += n, d += 4) {
        rgba[d] = src[s]
        rgba[d + 1] = src[s + 1]
        rgba[d + 2] = src[s + 2]
        rgba[d + 3] = 255
      }
    }
    pix.destroy()
    return { width, height, rgba, restored }
  } finally {
    page.destroy()
    scratch?.destroy()
  }
}

export function extractWords(page: MuPage): Word[] {
  const words: Word[] = []
  let text = ''
  let box: [number, number, number, number] | null = null
  let baseline = 0
  let fontName = ''
  let size = 0
  let vertical = false
  let color: [number, number, number] = [0, 0, 0]
  const flush = () => {
    if (text && box) {
      // Font quads include the full ascender/descender (~1.4× size). Trim to the glyph band
      // around the baseline so hit-testing and redaction don't spill into neighbouring lines.
      let rect: Rect
      if (vertical) {
        rect = { x: box[0], y: box[1], w: box[2] - box[0], h: box[3] - box[1] }
      } else {
        const top = Math.max(box[1], baseline - size * 0.82)
        const bottom = Math.min(box[3], baseline + size * 0.24)
        rect = { x: box[0], y: top, w: box[2] - box[0], h: Math.max(bottom - top, 1) }
      }
      const w: Word = { text, rect, baseline, fontName, size }
      if (vertical) w.vertical = true
      if (color.some((c) => c > 0.02)) w.color = color
      words.push(w)
    }
    text = ''
    box = null
  }
  const st = page.toStructuredText('preserve-whitespace')
  st.walk({
    beginLine(_bbox, _wmode, dir) {
      flush()
      vertical = Math.abs(dir[1]) > Math.abs(dir[0])
    },
    onChar(c, origin, font, sz, quad, col) {
      if (/\s/.test(c)) return flush()
      // Underscore runs are form blanks: keep them apart from a name typed on them.
      if (text && (c === '_') !== text.endsWith('_')) flush()
      const xs = [quad[0], quad[2], quad[4], quad[6]]
      const ys = [quad[1], quad[3], quad[5], quad[7]]
      const q: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      if (!box) {
        box = q
        baseline = origin[1]
        fontName = font.getName()
        size = sz
        color = toRgb(col as MuColor)
      } else {
        box = [Math.min(box[0], q[0]), Math.min(box[1], q[1]), Math.max(box[2], q[2]), Math.max(box[3], q[3])]
      }
      text += c
    },
    endLine: flush,
  })
  flush()
  st.destroy()
  return words
}

export async function getRemovables(index: number): Promise<Removable[]> {
  const page = requireDoc().loadPage(index)
  try {
    return findRemovables(page)
  } finally {
    page.destroy()
  }
}

/** Digital signature fields anywhere in the document, for the banner's "Remove signature" button. */
export async function getSignatureFields(): Promise<{ page: number; rect: Rect }[]> {
  const doc = requireDoc()
  const out: { page: number; rect: Rect }[] = []
  for (let i = 0; i < doc.countPages(); i++) {
    const page = doc.loadPage(i)
    for (const w of page.getWidgets()) {
      if (w.getFieldType() !== 'signature') continue
      const [x0, y0, x1, y1] = w.getBounds()
      out.push({ page: i, rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } })
    }
    page.destroy()
  }
  return out
}

export async function getWords(index: number): Promise<Word[]> {
  const page = requireDoc().loadPage(index)
  try {
    return extractWords(page)
  } finally {
    page.destroy()
  }
}
