import { PDFDocument, StandardFonts, type PDFFont } from 'pdf-lib'
import type { FontKey } from '../types'
import { fontKey } from '../fontStyle'

export const STANDARD_FONT: Record<FontKey, StandardFonts> = {
  Helvetica: StandardFonts.Helvetica,
  HelveticaBold: StandardFonts.HelveticaBold,
  HelveticaItalic: StandardFonts.HelveticaOblique,
  HelveticaBoldItalic: StandardFonts.HelveticaBoldOblique,
  TimesRoman: StandardFonts.TimesRoman,
  TimesRomanBold: StandardFonts.TimesRomanBold,
  TimesRomanItalic: StandardFonts.TimesRomanItalic,
  TimesRomanBoldItalic: StandardFonts.TimesRomanBoldItalic,
  Courier: StandardFonts.Courier,
  CourierBold: StandardFonts.CourierBold,
  CourierItalic: StandardFonts.CourierOblique,
  CourierBoldItalic: StandardFonts.CourierBoldOblique,
}

export const UNSUPPORTED_CHAR_MESSAGE = "This character isn't supported by the fallback font."

/** Times/Serif → Times, Courier/Mono → Courier, otherwise Helvetica; bold and italic/oblique carry over. */
export function pickFallbackFont(fontName: string): FontKey {
  const name = fontName.replace(/^[A-Z]{6}\+/, '').toLowerCase()
  const bold = /bold|black|heavy|semibold|demi/.test(name)
  let family: 'Helvetica' | 'TimesRoman' | 'Courier' = 'Helvetica'
  if (/courier|mono|consol/.test(name)) family = 'Courier'
  else if (/times|serif|georgia|garamond|cambria|book/.test(name) && !/sans/.test(name)) family = 'TimesRoman'
  const italic = /italic|oblique|-it$/.test(name)
  return fontKey({ family, bold, italic })
}

let measureDoc: Promise<PDFDocument> | null = null
const measureFonts = new Map<FontKey, Promise<PDFFont>>()

/** A standard font embedded in a throwaway document, for measuring and encodability checks. */
export function measureFont(font: FontKey): Promise<PDFFont> {
  let f = measureFonts.get(font)
  if (!f) {
    measureDoc ??= PDFDocument.create()
    f = measureDoc.then((d) => d.embedFont(STANDARD_FONT[font]))
    measureFonts.set(font, f)
  }
  return f
}

export async function canEncode(text: string, font: FontKey): Promise<boolean> {
  const f = await measureFont(font)
  try {
    for (const line of text.split(/\r?\n/)) f.encodeText(line)
    return true
  } catch {
    return false
  }
}

/** Width of `text` at 1 pt. */
export async function textWidthAt1pt(text: string, font: FontKey): Promise<number> {
  return (await measureFont(font)).widthOfTextAtSize(text, 1)
}
