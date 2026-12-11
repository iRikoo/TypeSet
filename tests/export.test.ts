import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { exportPdf } from '../src/lib/pdf/export'
import { getWords, openPdf } from '../src/lib/pdf/service'
import type { Edit, Word } from '../src/lib/types'
import { makeFixture, tinyPng } from './fixtures/makeFixture'

async function wordsOf(bytes: Uint8Array): Promise<Word[]> {
  const res = await openPdf(bytes)
  if (!res.ok) throw new Error('could not reopen output')
  return getWords(0)
}

async function fixEdit(bytes: Uint8Array, target: string, newText: string): Promise<Edit> {
  const w = (await wordsOf(bytes)).find((x) => x.text === target)!
  return { id: 'f', type: 'fixText', page: 0, rect: w.rect, baseline: w.baseline, newText, size: w.size,
           color: [0, 0, 0], font: 'Helvetica', background: [1, 1, 1] }
}

const addText = (x: number, y: number, text: string): Edit =>
  ({ id: 'a', type: 'addText', page: 0, rect: { x, y, w: 120, h: 14.4 }, text, size: 12, color: [0, 0, 0], font: 'Helvetica' })

describe('exportPdf', () => {
  it('really removes the fixed word', async () => {
    const src = await makeFixture()
    const out = await exportPdf(src, [await fixEdit(src, 'Jonh', 'John')])
    const texts = (await wordsOf(out)).map((w) => w.text)
    expect(texts).toContain('John')
    expect(texts).not.toContain('Jonh')
    expect(texts).toContain('Smith')
    expect(texts).toContain('2026-12-11')
  })

  it('places added text where asked', async () => {
    const out = await exportPdf(await makeFixture(), [addText(72, 200, 'Approved')])
    const w = (await wordsOf(out)).find((x) => x.text === 'Approved')!
    expect(w).toBeDefined()
    expect(Math.abs(w.rect.y - 200)).toBeLessThanOrEqual(3)
    expect(Math.abs(w.rect.x - 72)).toBeLessThanOrEqual(1)
  })

  it('exports non-ASCII replacements', async () => {
    const src = await makeFixture()
    const out = await exportPdf(src, [await fixEdit(src, 'Smith', 'Peñaranda')])
    expect((await wordsOf(out)).map((w) => w.text)).toContain('Peñaranda')
  })

  it('throws a clear message for characters the font cannot encode', async () => {
    const src = await makeFixture()
    await expect(exportPdf(src, [await fixEdit(src, 'Smith', '李')])).rejects.toThrow("isn't supported")
  })

  it('lands added text correctly on a 90° rotated page', async () => {
    const out = await exportPdf(await makeFixture({ rotate: 90 }), [addText(100, 100, 'Rotated')])
    const w = (await wordsOf(out)).find((x) => x.text === 'Rotated')!
    expect(w).toBeDefined()
    expect(Math.abs(w.rect.x - 100)).toBeLessThanOrEqual(3)
    expect(Math.abs(w.rect.y - 100)).toBeLessThanOrEqual(3)
  })

  it('flags sideways words on a rotated page instead of trimming them', async () => {
    const words = await wordsOf(await makeFixture({ rotate: 90 }))
    const jonh = words.find((w) => w.text === 'Jonh')!
    expect(jonh.vertical).toBe(true)
    expect(jonh.rect.h).toBeGreaterThan(20) // the whole word, running down the page
  })

  it('fixes a word on a rotated page whose text reads upright', async () => {
    // Content drawn rotated so it reads horizontally once /Rotate 90 is applied: the usual scanned-and-rotated case.
    const { PDFDocument: D, StandardFonts, degrees } = await import('pdf-lib')
    const d = await D.create()
    const page = d.addPage([595, 842])
    const f = await d.embedFont(StandardFonts.Helvetica)
    page.drawText('Name: Jonh Smith', { x: 100, y: 100, size: 12, font: f, rotate: degrees(90) })
    page.setRotation(degrees(90))
    const src = await d.save()
    const fix = await fixEdit(src, 'Jonh', 'John')
    const out = await exportPdf(src, [fix])
    const words = await wordsOf(out)
    const john = words.find((w) => w.text === 'John')!
    expect(john).toBeDefined()
    expect(john.vertical).toBeUndefined()
    expect(Math.abs(john.rect.x - fix.rect.x)).toBeLessThanOrEqual(1.5)
    expect(Math.abs(john.baseline - fix.baseline)).toBeLessThanOrEqual(1)
    expect(words.map((w) => w.text)).not.toContain('Jonh')
    expect(words.map((w) => w.text)).toContain('Smith')
  })

  it('draws a moved replacement in the chosen font at its new position', async () => {
    const src = await makeFixture()
    const fix = { ...(await fixEdit(src, 'Jonh', 'John')), font: 'TimesRomanBoldItalic' as const, textX: 300, baseline: 400 }
    const words = await wordsOf(await exportPdf(src, [fix as Edit]))
    const john = words.find((w) => w.text === 'John')!
    expect(Math.abs(john.rect.x - 300)).toBeLessThanOrEqual(1)
    expect(Math.abs(john.baseline - 400)).toBeLessThanOrEqual(1)
    expect(john.fontName).toMatch(/Times.*Bold.*Italic/i)
    expect(words.map((w) => w.text)).not.toContain('Jonh')
  })

  it('embeds a signature image', async () => {
    const png = await tinyPng(10)
    const out = await exportPdf(await makeFixture(), [{ id: 's', type: 'signature', page: 0, rect: { x: 300, y: 600, w: 100, h: 40 }, png }])
    const doc = await PDFDocument.load(out)
    expect(doc.getPageCount()).toBe(1)
  })
})
