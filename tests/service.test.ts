import { describe, expect, it } from 'vitest'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { getWords, openPdf, renderPage } from '../src/lib/pdf/service'
import { makeEncryptedFixture, makeFixture } from './fixtures/makeFixture'

describe('MuPDF service', () => {
  it('opens a PDF and reports page size', async () => {
    const res = await openPdf(await makeFixture())
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.pages).toHaveLength(1)
    expect(res.pages[0].width).toBe(595)
    expect(res.pages[0].height).toBe(842)
  })

  it('reports rotated size', async () => {
    const res = await openPdf(await makeFixture({ rotate: 90 }))
    if (!res.ok) throw new Error('open failed')
    expect(res.pages[0]).toMatchObject({ width: 842, height: 595, rotation: 90, mediaWidth: 595, mediaHeight: 842 })
  })

  it('detects encrypted and invalid files', async () => {
    expect(await openPdf(await makeEncryptedFixture())).toEqual({ ok: false, reason: 'encrypted' })
    expect(await openPdf(new TextEncoder().encode('garbage'))).toEqual({ ok: false, reason: 'invalid' })
  })

  it('extracts words with positions', async () => {
    await openPdf(await makeFixture())
    const words = await getWords(0)
    const texts = words.map((w) => w.text)
    expect(texts).toContain('Jonh')
    expect(texts).toContain('Smith')
    const doc = await PDFDocument.create()
    const helv = await doc.embedFont(StandardFonts.Helvetica)
    const jonh = words.find((w) => w.text === 'Jonh')!
    expect(Math.abs(jonh.rect.x - (72 + helv.widthOfTextAtSize('Name: ', 12)))).toBeLessThanOrEqual(1)
    expect(jonh.rect.h).toBeGreaterThan(8)
    expect(jonh.rect.h).toBeLessThan(16)
    expect(jonh.baseline).toBeCloseTo(842 - 770, 0)
    expect(jonh.color).toBeUndefined() // black text carries no colour
  })

  it('renders a page to RGBA', async () => {
    await openPdf(await makeFixture())
    const img = await renderPage(0, 1)
    expect(img.width).toBe(595)
    expect(img.height).toBe(842)
    expect(img.rgba.length).toBe(595 * 842 * 4)
  })
})
