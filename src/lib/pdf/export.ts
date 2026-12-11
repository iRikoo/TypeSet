import { PDFDocument, degrees, rgb, type PDFFont } from 'pdf-lib'
import type { Edit, FontKey, PageInfo } from '../types'
import { pagePointToPdfLib, pageRectToPdfLib } from './coords'
import { STANDARD_FONT, UNSUPPORTED_CHAR_MESSAGE } from './fonts'
import { loadMupdf } from './mupdf'
import { pageInfoOf } from './service'
import { redactPage, type RestoredGlyph } from './redact'
import { pickFallbackFont } from './fonts'

import { ADD_TEXT_BASELINE, LINE_HEIGHT } from './layout'
export { ADD_TEXT_BASELINE, LINE_HEIGHT }

/**
 * 1. MuPDF removes the glyphs under every Fix Text edit (true redaction, no black boxes, nothing painted over).
 * 2. pdf-lib draws replacement text, new text and signature images.
 */
export async function exportPdf(original: Uint8Array, edits: Edit[]): Promise<Uint8Array> {
  const mupdf = await loadMupdf()
  const doc = new mupdf.PDFDocument(original)
  let pages: PageInfo[]
  let redacted: Uint8Array
  const restored = new Map<number, RestoredGlyph[]>()
  try {
    pages = Array.from({ length: doc.countPages() }, (_, i) => {
      const p = doc.loadPage(i)
      const info = pageInfoOf(p)
      p.destroy()
      return info
    })

    const touched = new Set(edits.filter((e) => e.type === 'fixText' || e.type === 'erase').map((e) => e.page))
    for (const index of touched) {
      const page = doc.loadPage(index)
      const fixes = edits.flatMap((e) => (e.type === 'fixText' && e.page === index ? [e] : []))
      const erases = edits.flatMap((e) => (e.type === 'erase' && e.page === index ? [{ rect: e.rect, only: e.only }] : []))
      restored.set(index, redactPage(mupdf, page, fixes, erases))
      page.destroy()
    }
    // garbage=compact drops objects nothing references any more, such as the page's old content stream:
    // without it the removed text would still sit in the file, invisible but recoverable.
    const buf = doc.saveToBuffer('garbage=compact')
    redacted = buf.asUint8Array().slice()
    buf.destroy()
  } finally {
    doc.destroy()
  }

  const out = await PDFDocument.load(redacted, { updateMetadata: false })
  const fonts = new Map<FontKey, PDFFont>()
  const font = async (k: FontKey) => {
    let f = fonts.get(k)
    if (!f) fonts.set(k, (f = await out.embedFont(STANDARD_FONT[k])))
    return f
  }
  const encodeCheck = (f: PDFFont, text: string) => {
    try {
      f.encodeText(text)
    } catch {
      throw new Error(UNSUPPORTED_CHAR_MESSAGE)
    }
  }

  // Underscores (form blanks) that sat under a fixed word go back first, under the replacement text.
  for (const [index, glyphs] of restored) {
    const info = pages[index]
    const page = out.getPage(index)
    for (const g of glyphs) {
      const at = pagePointToPdfLib(g.x, g.y, info)
      page.drawText('_', { x: at.x, y: at.y, size: g.size, font: await font(pickFallbackFont(g.fontName)), color: rgb(...g.color), rotate: degrees(info.rotation) })
    }
  }

  for (const e of edits) {
    const info = pages[e.page]
    const page = out.getPage(e.page)
    if (!info) continue
    const rotate = degrees(info.rotation)
    if (e.type === 'fixText') {
      const f = await font(e.font)
      encodeCheck(f, e.newText)
      // No cover-up box: redaction already removed the old glyphs, and a box would hide lines and shading under them.
      const at = pagePointToPdfLib(e.textX ?? e.rect.x, e.textY ?? e.baseline, info)
      page.drawText(e.newText, { x: at.x, y: at.y, size: e.size, font: f, color: rgb(...e.color), rotate })
    } else if (e.type === 'addText') {
      const f = await font(e.font)
      e.text.split(/\r?\n/).forEach((line, i) => {
        if (!line) return
        encodeCheck(f, line)
        const at = pagePointToPdfLib(e.rect.x, e.rect.y + e.size * ADD_TEXT_BASELINE + i * e.size * LINE_HEIGHT, info)
        page.drawText(line, { x: at.x, y: at.y, size: e.size, font: f, color: rgb(...e.color), rotate })
      })
    } else if (e.type === 'signature') {
      const img = await out.embedPng(e.png)
      const r = pageRectToPdfLib(e.rect, info)
      page.drawImage(img, { x: r.x, y: r.y, width: r.w, height: r.h, rotate })
    }
  }
  return out.save()
}
