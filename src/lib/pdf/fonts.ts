import { PDFDocument, StandardFonts, type PDFFont } from 'pdf-lib'
import type { FontKey } from '../types'

export const STANDARD_FONT: Record<FontKey, StandardFonts> = {
  Helvetica: StandardFonts.Helvetica,
  HelveticaBold: StandardFonts.HelveticaBold,
  TimesRoman: StandardFonts.TimesRoman,
  TimesRomanBold: StandardFonts.TimesRomanBold,
  Courier: StandardFonts.Courier,
  CourierBold: StandardFonts.CourierBold,
}

export const UNSUPPORTED_CHAR_MESSAGE = "This character isn't supported by the fallback font."

/** Times/Serif → Times, Courier/Mono → Courier, otherwise Helvetica; "Bold" picks the bold variant. */
export function pickFallbackFont(fontName: string): FontKey {
  const name = fontName.replace(/^[A-Z]{6}\+/, '').toLowerCase()
  const bold = /bold|black|heavy|semibold|demi/.test(name)
  let family: 'Helvetica' | 'TimesRoman' | 'Courier' = 'Helvetica'
  if (/courier|mono|consol/.test(name)) family = 'Courier'
  else if (/times|serif|georgia|garamond|cambria|book/.test(name) && !/sans/.test(name)) family = 'TimesRoman'
  return bold ? (`${family}Bold` as FontKey) : family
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
