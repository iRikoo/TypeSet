import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { makeFixture } from './fixtures/makeFixture'

describe('makeFixture', () => {
  it('returns a one-page A4 PDF', async () => {
    const bytes = await makeFixture()
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(1)
    const { width, height } = doc.getPage(0).getSize()
    expect([width, height]).toEqual([595, 842])
  })

  it('can rotate the page 90 degrees', async () => {
    const doc = await PDFDocument.load(await makeFixture({ rotate: 90 }))
    expect(doc.getPage(0).getRotation().angle).toBe(90)
  })
})
