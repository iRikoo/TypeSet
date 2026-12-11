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

  it('fixes words on a rotated page', async () => {
    const src = await makeFixture({ rotate: 90 })
    const out = await exportPdf(src, [await fixEdit(src, 'Jonh', 'John')])
    const words = await wordsOf(out)
    const john = words.find((w) => w.text === 'John')
    expect(john).toBeDefined()
    expect(words.map((w) => w.text)).not.toContain('Jonh')
  })

  it('embeds a signature image', async () => {
    const png = await tinyPng(10)
    const out = await exportPdf(await makeFixture(), [{ id: 's', type: 'signature', page: 0, rect: { x: 300, y: 600, w: 100, h: 40 }, png }])
    const doc = await PDFDocument.load(out)
    expect(doc.getPageCount()).toBe(1)
  })
})
