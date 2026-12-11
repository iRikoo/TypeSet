import { describe, expect, it } from 'vitest'
import { canEncode, pickFallbackFont } from '../src/lib/pdf/fonts'

describe('fonts', () => {
  it('picks a fallback family', () => {
    expect(pickFallbackFont('ABCDEF+TimesNewRomanPS-BoldMT')).toBe('TimesRomanBold')
    expect(pickFallbackFont('CourierNewPSMT')).toBe('Courier')
    expect(pickFallbackFont('Arial')).toBe('Helvetica')
    expect(pickFallbackFont('Arial-BoldMT')).toBe('HelveticaBold')
    expect(pickFallbackFont('MicrosoftSansSerif')).toBe('Helvetica')
    expect(pickFallbackFont('Arial-BoldItalicMT')).toBe('HelveticaBoldItalic')
    expect(pickFallbackFont('TimesNewRomanPS-ItalicMT')).toBe('TimesRomanItalic')
  })
  it('checks encodability', async () => {
    expect(await canEncode('Peñaranda', 'Helvetica')).toBe(true)
    expect(await canEncode('李', 'Helvetica')).toBe(false)
  })
})

describe('font keys', () => {
  it('round-trips family, bold and italic', async () => {
    const { fontKey, parseFontKey, cssFont } = await import('../src/lib/fontStyle')
    expect(fontKey({ family: 'Courier', bold: true, italic: true })).toBe('CourierBoldItalic')
    expect(parseFontKey('TimesRomanItalic')).toEqual({ family: 'TimesRoman', bold: false, italic: true })
    expect(cssFont('HelveticaBold')).toMatchObject({ weight: 700, style: 'normal' })
  })
})
