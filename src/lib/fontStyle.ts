import type { FontFamily, FontKey } from './types'

/** The font families a PDF viewer always has (the PDF standard 14), so nothing needs embedding or downloading. */
export const FONT_FAMILIES: { id: FontFamily; label: string; css: string }[] = [
  { id: 'Helvetica', label: 'Helvetica', css: 'Helvetica, Arial, sans-serif' },
  { id: 'TimesRoman', label: 'Times', css: '"Times New Roman", Times, serif' },
  { id: 'Courier', label: 'Courier', css: '"Courier New", Courier, monospace' },
]

export type FontStyle = { family: FontFamily; bold: boolean; italic: boolean }

export function fontKey({ family, bold, italic }: FontStyle): FontKey {
  return `${family}${bold ? 'Bold' : ''}${italic ? 'Italic' : ''}` as FontKey
}

export function parseFontKey(key: FontKey): FontStyle {
  const family = (FONT_FAMILIES.find((f) => key.startsWith(f.id))?.id ?? 'Helvetica') as FontFamily
  return { family, bold: key.includes('Bold'), italic: key.includes('Italic') }
}

/** CSS that previews a font key on screen. */
export function cssFont(key: FontKey): { family: string; weight: number; style: string } {
  const s = parseFontKey(key)
  return {
    family: FONT_FAMILIES.find((f) => f.id === s.family)!.css,
    weight: s.bold ? 700 : 400,
    style: s.italic ? 'italic' : 'normal',
  }
}
