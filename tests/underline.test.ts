import { describe, expect, it } from 'vitest'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { exportPdf } from '../src/lib/pdf/export'
import { getWords, openPdf, renderPage } from '../src/lib/pdf/service'
import type { Edit } from '../src/lib/types'

/** "Name:" then a name sitting on a signature-style underline, drawn either as a vector line or as underscores. */
async function form(kind: 'vector' | 'underscores' | 'joined'): Promise<Uint8Array> {
  const d = await PDFDocument.create()
  const p = d.addPage([595, 842])
  const f = await d.embedFont(StandardFonts.Helvetica)
  if (kind === 'vector') p.drawLine({ start: { x: 60, y: 698 }, end: { x: 300, y: 698 }, thickness: 1, color: rgb(0, 0, 0) })
  if (kind === 'underscores') p.drawText('________________________________', { x: 60, y: 700, size: 12, font: f })
  p.drawText(kind === 'joined' ? '_____Manuel Dela Cruz' : 'Manuel Dela Cruz', { x: 100, y: 700, size: 12, font: f })
  return d.save()
}

async function fix(bytes: Uint8Array, target: string, newText: string): Promise<{ edit: Edit; out: Uint8Array }> {
  const res = await openPdf(bytes)
  if (!res.ok) throw new Error('open')
  const w = (await getWords(0)).find((x) => x.text === target)
  if (!w) throw new Error(`no word ${target}: ${(await getWords(0)).map((x) => x.text).join('|')}`)
  const edit: Edit = { id: 'f', type: 'fixText', page: 0, rect: w.rect, baseline: w.baseline, newText, size: w.size,
                       color: [0, 0, 0], font: 'Helvetica' }
  return { edit, out: await exportPdf(bytes, [edit]) }
}

/** Darkest pixel along a horizontal page-space line between x0 and x1 (0 = black, 255 = white). */
async function darkestOnRow(bytes: Uint8Array, y: number, x0: number, x1: number): Promise<number> {
  await openPdf(bytes)
  const img = await renderPage(0, 4)
  let min = 255
  for (let yy = Math.floor(y * 4) - 3; yy <= Math.ceil(y * 4) + 3; yy++)
    for (let x = Math.floor(x0 * 4); x < x1 * 4; x++) min = Math.min(min, img.rgba[(yy * img.width + x) * 4])
  return min
}

describe('fixing a name on an underline', () => {
  it('keeps a vector underline under the fixed word', async () => {
    const { out } = await fix(await form('vector'), 'Manuel', 'Manolo')
    // Underline at PDF y=698 → page y=144; check under the fixed word (x≈100–140).
    expect(await darkestOnRow(out, 842 - 698, 102, 138)).toBeLessThan(100)
  })

  it('keeps underscore characters under the fixed word', async () => {
    const { out } = await fix(await form('underscores'), 'Manuel', 'Manolo')
    await openPdf(out)
    const words = (await getWords(0)).map((w) => w.text)
    expect(words).toContain('Manolo')
    expect(words.join('').split('').filter((c) => c === '_').length).toBe(32) // all 32 underscores survive
    // and the line is still drawn under the new name (Helvetica underscore ink sits ~1.5–2.7 pt below the baseline)
    expect(await darkestOnRow(out, 842 - 700 + 2.1, 102, 138)).toBeLessThan(100)
  })

  it('treats underscores joined to a name as a separate blank', async () => {
    const { out } = await fix(await form('joined'), 'Manuel', 'Manolo')
    await openPdf(out)
    const words = (await getWords(0)).map((w) => w.text)
    expect(words).toContain('Manolo')
    expect(words.join(' ')).toContain('_____')
  })
})

describe('preview render with fixes', () => {
  it('renders the redacted page and reports underscores to redraw', async () => {
    const bytes = await form('underscores')
    await openPdf(bytes)
    const w = (await getWords(0)).find((x) => x.text === 'Manuel')!
    const img = await renderPage(0, 1, [{ rect: w.rect, baseline: w.baseline, size: w.size }])
    expect(img.restored.length).toBeGreaterThan(3)
    expect(img.restored.every((g) => Math.abs(g.y - w.baseline) < 0.5)).toBe(true)
    // the original document is untouched: the word is still there
    expect((await getWords(0)).map((x) => x.text)).toContain('Manuel')
  })
})
