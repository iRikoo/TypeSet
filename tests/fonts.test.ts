import { describe, expect, it } from 'vitest'
import { canEncode, pickFallbackFont } from '../src/lib/pdf/fonts'

describe('fonts', () => {
  it('picks a fallback family', () => {
    expect(pickFallbackFont('ABCDEF+TimesNewRomanPS-BoldMT')).toBe('TimesRomanBold')
    expect(pickFallbackFont('CourierNewPSMT')).toBe('Courier')
    expect(pickFallbackFont('Arial')).toBe('Helvetica')
    expect(pickFallbackFont('Arial-BoldMT')).toBe('HelveticaBold')
    expect(pickFallbackFont('MicrosoftSansSerif')).toBe('Helvetica')
  })
  it('checks encodability', async () => {
    expect(await canEncode('Peñaranda', 'Helvetica')).toBe(true)
    expect(await canEncode('李', 'Helvetica')).toBe(false)
  })
})
