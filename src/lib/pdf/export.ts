import { PDFDocument, degrees, rgb, type PDFFont } from 'pdf-lib'
import type { Edit, FontKey, PageInfo } from '../types'
import { pagePointToPdfLib, pageRectToPdfLib } from './coords'
import { STANDARD_FONT, UNSUPPORTED_CHAR_MESSAGE } from './fonts'
import { loadMupdf } from './mupdf'
import { pageInfoOf } from './service'

/** Where the first baseline of an Add Text box sits, as a fraction of font size below the box top. */
export const ADD_TEXT_BASELINE = 0.9
export const LINE_HEIGHT = 1.2

/**
 * 1. MuPDF removes the glyphs under every Fix Text edit (true redaction, no black boxes).
 * 2. pdf-lib draws replacement text, new text and signature images.
 */
export async function exportPdf(original: Uint8Array, edits: Edit[]): Promise<Uint8Array> {
  const mupdf = await loadMupdf()
  const doc = new mupdf.PDFDocument(original)
  let pages: PageInfo[]
  let redacted: Uint8Array
  try {
    pages = Array.from({ length: doc.countPages() }, (_, i) => {
      const p = doc.loadPage(i)
      const info = pageInfoOf(p)
      p.destroy()
      return info
    })

    const fixesByPage = new Map<number, Edit[]>()
    for (const e of edits) if (e.type === 'fixText') fixesByPage.set(e.page, [...(fixesByPage.get(e.page) ?? []), e])
    for (const [index, fixes] of fixesByPage) {
      const page = doc.loadPage(index)
      for (const e of fixes) {
        const annot = page.createAnnotation('Redact')
        annot.setRect([e.rect.x, e.rect.y, e.rect.x + e.rect.w, e.rect.y + e.rect.h])
      }
      page.applyRedactions(
        false,
        mupdf.PDFPage.REDACT_IMAGE_NONE,
        mupdf.PDFPage.REDACT_LINE_ART_NONE,
        mupdf.PDFPage.REDACT_TEXT_REMOVE,
      )
      page.destroy()
    }
    const buf = doc.saveToBuffer('')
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

  for (const e of edits) {
    const info = pages[e.page]
    const page = out.getPage(e.page)
    if (!info) continue
    const rotate = degrees(info.rotation)
    if (e.type === 'fixText') {
      const f = await font(e.font)
      encodeCheck(f, e.newText)
      const bg = pageRectToPdfLib({ x: e.rect.x - 0.5, y: e.rect.y - 0.5, w: e.rect.w + 1, h: e.rect.h + 1 }, info)
      page.drawRectangle({ x: bg.x, y: bg.y, width: bg.w, height: bg.h, rotate, color: rgb(...e.background) })
      const at = pagePointToPdfLib(e.rect.x, e.baseline, info)
      page.drawText(e.newText, { x: at.x, y: at.y, size: e.size, font: f, color: rgb(...e.color), rotate })
    } else if (e.type === 'addText') {
      const f = await font(e.font)
      e.text.split(/\r?\n/).forEach((line, i) => {
        if (!line) return
        encodeCheck(f, line)
        const at = pagePointToPdfLib(e.rect.x, e.rect.y + e.size * ADD_TEXT_BASELINE + i * e.size * LINE_HEIGHT, info)
        page.drawText(line, { x: at.x, y: at.y, size: e.size, font: f, color: rgb(...e.color), rotate })
      })
    } else {
      const img = await out.embedPng(e.png)
      const r = pageRectToPdfLib(e.rect, info)
      page.drawImage(img, { x: r.x, y: r.y, width: r.w, height: r.h, rotate })
    }
  }
  return out.save()
}
