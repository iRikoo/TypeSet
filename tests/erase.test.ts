import { describe, expect, it } from 'vitest'
import { exportPdf } from '../src/lib/pdf/export'
import { getRemovables, getSignatureFields, getWords, openPdf, renderPage } from '../src/lib/pdf/service'
import { detectWarnings } from '../src/lib/pdf/warnings'
import { clusterDrawings } from '../src/lib/pdf/removables'
import type { Edit, EraseOnly, Rect } from '../src/lib/types'
import { makeExistingSignaturesFixture } from './fixtures/makeFixture'

/** Darkest pixel inside a page-space rect (0 = black, 255 = white). */
async function darkest(bytes: Uint8Array, r: Rect): Promise<number> {
  await openPdf(bytes)
  const img = await renderPage(0, 2)
  let min = 255
  for (let y = Math.ceil(r.y * 2); y < (r.y + r.h) * 2; y++)
    for (let x = Math.ceil(r.x * 2); x < (r.x + r.w) * 2; x++) min = Math.min(min, img.rgba[(y * img.width + x) * 4])
  return min
}

const erase = (rect: Rect, only?: EraseOnly): Edit => ({ id: 'e' + rect.x, type: 'erase', page: 0, rect, ...(only ? { only } : {}) })
const pad = (r: Rect, p = 1.5): Rect => ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p })

describe('finding existing signatures', () => {
  it('finds the image, the drawn strokes, the ruled line and the signature field as separate targets', async () => {
    await openPdf(await makeExistingSignaturesFixture())
    const found = await getRemovables(0)
    const kinds = found.map((f) => f.kind)
    expect(kinds).toContain('image')
    expect(kinds).toContain('signature')
    expect(kinds).toContain('line')
    const drawing = found.find((f) => f.kind === 'drawing')!
    expect(drawing.rect.x).toBeLessThanOrEqual(90) // contains the strokes (90..150)
    expect(drawing.rect.x + drawing.rect.w).toBeGreaterThanOrEqual(150)
    expect(await getSignatureFields()).toEqual([{ page: 0, rect: expect.objectContaining({ x: 350, w: 150 }) }])
  })

  it('clusters nearby strokes into one drawing', () => {
    const r = (x: number) => ({ x, y: 10, w: 5, h: 5 })
    expect(clusterDrawings([r(0), r(7), r(14), r(100)])).toHaveLength(2)
  })
})

describe('erasing', () => {
  it('erases everything inside a dragged box, and nothing outside it', async () => {
    const src = await makeExistingSignaturesFixture()
    await openPdf(src)
    const jonh = (await getWords(0)).find((w) => w.text === 'Jonh')!
    const out = await exportPdf(src, [erase(pad(jonh.rect, 0.5))])
    await openPdf(out)
    const texts = (await getWords(0)).map((w) => w.text)
    expect(texts).not.toContain('Jonh')
    expect(texts).toEqual(expect.arrayContaining(['Name:', 'Smith', 'Witness']))
  })

  it('removes an image signature but keeps the text', async () => {
    const src = await makeExistingSignaturesFixture()
    await openPdf(src)
    const img = (await getRemovables(0)).find((f) => f.kind === 'image')!
    expect(await darkest(src, img.rect)).toBeLessThan(100)
    const out = await exportPdf(src, [erase(pad(img.rect), 'image')])
    expect(await darkest(out, img.rect)).toBeGreaterThan(240)
    await openPdf(out)
    expect((await getWords(0)).map((w) => w.text)).toContain('Jonh')
  })

  it('removes drawn strokes and keeps the signature line under them', async () => {
    const src = await makeExistingSignaturesFixture()
    await openPdf(src)
    const found = await getRemovables(0)
    const drawing = found.find((f) => f.kind === 'drawing')!
    const out = await exportPdf(src, [erase(pad(drawing.rect), 'drawing')])
    await openPdf(out)
    const after = await getRemovables(0)
    expect(after.some((f) => f.kind === 'drawing')).toBe(false)
    expect(after.some((f) => f.kind === 'line')).toBe(true)
    expect((await getWords(0)).map((w) => w.text)).toContain('Witness') // nearby text survives a drawing erase
  })

  it('removes a digital signature field, so the PDF no longer counts as signed', async () => {
    const src = await makeExistingSignaturesFixture()
    expect((await detectWarnings(src, [1])).signed).toBe(true)
    await openPdf(src)
    const [field] = await getSignatureFields()
    const out = await exportPdf(src, [erase(pad(field.rect), 'annotation')])
    await openPdf(out)
    expect(await getSignatureFields()).toEqual([])
    expect((await detectWarnings(out, [1])).signed).toBe(false)
    expect(await darkest(out, { x: 355, y: 255, w: 140, h: 30 })).toBeGreaterThan(240)
  })

  it('shows the erase in the preview render without changing the open document', async () => {
    const src = await makeExistingSignaturesFixture()
    await openPdf(src)
    const img = (await getRemovables(0)).find((f) => f.kind === 'image')!
    const r = await renderPage(0, 1, [], [{ rect: pad(img.rect), only: 'image' }])
    const cx = Math.round(img.rect.x + img.rect.w / 2), cy = Math.round(img.rect.y + img.rect.h / 2)
    expect(r.rgba[(cy * r.width + cx) * 4]).toBeGreaterThan(240)
    expect((await getRemovables(0)).some((f) => f.kind === 'image')).toBe(true)
  })
})
