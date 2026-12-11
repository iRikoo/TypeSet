import { describe, expect, it } from 'vitest'
import { validateFile } from '../src/lib/pdf/validate'
import { makeFixture } from './fixtures/makeFixture'

describe('validateFile', () => {
  it('accepts a PDF', async () => {
    expect(validateFile('a.pdf', await makeFixture())).toEqual({ ok: true })
  })
  it('rejects non-PDF bytes', () => {
    expect(validateFile('a.pdf', new TextEncoder().encode('hello'))).toEqual({ ok: false, message: 'Please choose a PDF file.' })
  })
  it('rejects files over 50 MB', () => {
    const big = new Uint8Array(51 * 1024 * 1024)
    big.set(new TextEncoder().encode('%PDF-'))
    expect(validateFile('a.pdf', big)).toEqual({ ok: false, message: 'File is larger than 50 MB.' })
  })
})
