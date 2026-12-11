import { describe, expect, it } from 'vitest'
import { exportPdf } from '../src/lib/pdf/export'
import { getRemovables, getWords, openPdf } from '../src/lib/pdf/service'
import { loadMupdf } from '../src/lib/pdf/mupdf'
import type { Edit } from '../src/lib/types'
import { makeExistingSignaturesFixture, makeFixture } from './fixtures/makeFixture'

/** Every stream in the file, decoded, as latin1 text: including objects nothing references any more. */
async function allStreamText(bytes: Uint8Array): Promise<string> {
  const mupdf = await loadMupdf()
  const doc = mupdf.PDFDocument.openDocument(bytes, 'application/pdf') as import('mupdf').PDFDocument
  let out = ''
  try {
    for (let i = 1; i < doc.countObjects(); i++) {
      const obj = doc.newIndirect(i)
      if (!obj.isStream()) continue
      try {
        out += obj.readStream().asString() + '\n'
      } catch {
        /* images and other binary streams */
      }
    }
  } finally {
    doc.destroy()
  }
  return out
}
const hex = (s: string) => [...s].map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')).join('')
const mentions = (text: string, word: string) => text.includes(word) || text.toUpperCase().includes(hex(word))

describe('removed content leaves no trace in the file', () => {
  it('a fixed word is not left behind in an unused object', async () => {
    const src = await makeFixture({ lines: ['Name: Jonh Smith'] })
    expect(mentions(await allStreamText(src), 'Jonh')).toBe(true) // the check can see the original
    await openPdf(src)
    const w = (await getWords(0)).find((x) => x.text === 'Jonh')!
    const fix: Edit = { id: 'f', type: 'fixText', page: 0, rect: w.rect, baseline: w.baseline, newText: 'John', size: w.size, color: [0, 0, 0], font: 'Helvetica' }
    const out = await exportPdf(src, [fix])
    const text = await allStreamText(out)
    expect(mentions(text, 'Jonh')).toBe(false)
    expect(mentions(text, 'Smith')).toBe(true)
  })

  it('an erased digital signature leaves no orphaned appearance stream', async () => {
    const src = await makeExistingSignaturesFixture()
    const sigPath = '10 10 m 40 30 l 70 8 l 140 28 l S'
    expect((await allStreamText(src)).includes(sigPath)).toBe(true)
    await openPdf(src)
    const field = (await getRemovables(0)).find((r) => r.kind === 'signature')!
    const out = await exportPdf(src, [{ id: 'e', type: 'erase', page: 0, rect: { x: field.rect.x - 2, y: field.rect.y - 2, w: field.rect.w + 4, h: field.rect.h + 4 }, only: 'annotation' }])
    expect((await allStreamText(out)).includes(sigPath)).toBe(false)
  })
})
