import { describe, expect, it } from 'vitest'
import { fitInside } from '../src/lib/edit/image'
import { hitTestWord } from '../src/lib/edit/hitTest'
import { fitFontSize } from '../src/lib/edit/fit'
import { detectWarnings } from '../src/lib/pdf/warnings'
import type { Word } from '../src/lib/types'
import { makeFixture, makeScannedFixture, makeSignedFixture } from './fixtures/makeFixture'

describe('fitInside', () => {
  it('shrinks keeping aspect, never grows', () => {
    expect(fitInside(400, 100, 200, 200)).toEqual({ w: 200, h: 50 })
    expect(fitInside(50, 50, 200, 200)).toEqual({ w: 50, h: 50 })
  })
})

describe('hitTestWord', () => {
  const w = (text: string, x: number, y: number, ww: number, h: number): Word =>
    ({ text, rect: { x, y, w: ww, h }, baseline: y + h, fontName: 'Helvetica', size: 12 })
  const words = [w('Name:', 72, 60, 34, 12), w('Jonh', 110, 60, 26, 12), w('J', 110, 60, 5, 12)]
  it('finds the word, gaps give null, prefers smaller', () => {
    expect(hitTestWord(words, 120, 65)?.text).toBe('Jonh')
    expect(hitTestWord(words, 108, 65)).toBeNull()
    expect(hitTestWord(words, 112, 65)?.text).toBe('J')
  })
})

describe('fitFontSize', () => {
  it('applies the shrink rule', () => {
    expect(fitFontSize(2, 30, 12)).toEqual({ size: 12, overflow: false })
    const mid = fitFontSize(50 / 12, 30, 12)
    expect(mid.overflow).toBe(false)
    expect(mid.size * (50 / 12)).toBeLessThanOrEqual(36)
    expect(fitFontSize(100 / 12, 30, 12)).toEqual({ size: 8.4, overflow: true })
  })
})

describe('detectWarnings', () => {
  it('flags scanned and signed documents', async () => {
    expect(await detectWarnings(await makeFixture(), [6])).toEqual({ scanned: false, signed: false })
    expect((await detectWarnings(await makeScannedFixture(), [0])).scanned).toBe(true)
    expect((await detectWarnings(await makeSignedFixture(), [6])).signed).toBe(true)
  })
})
