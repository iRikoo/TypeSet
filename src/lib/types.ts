export type Rect = { x: number; y: number; w: number; h: number } // MuPDF page space: points, origin top-left, y down
export type RGB = [number, number, number] // 0..1
export type FontKey = 'Helvetica' | 'HelveticaBold' | 'TimesRoman' | 'TimesRomanBold' | 'Courier' | 'CourierBold'

/**
 * width/height: displayed (rotated) page size.
 * mediaWidth/mediaHeight/cropX/cropY: the unrotated visible box in PDF user space, which pdf-lib draws in.
 */
export type PageInfo = {
  width: number
  height: number
  rotation: 0 | 90 | 180 | 270
  mediaWidth: number
  mediaHeight: number
  cropX: number
  cropY: number
}

/** vertical: the text runs sideways on the displayed page (Fix Text supports horizontal text only). */
export type Word = { text: string; rect: Rect; baseline: number; fontName: string; size: number; vertical?: boolean }

export type FixTextEdit = {
  id: string; type: 'fixText'; page: number; rect: Rect; baseline: number
  newText: string; size: number; color: RGB; font: FontKey; background: RGB
}
export type AddTextEdit = {
  id: string; type: 'addText'; page: number; rect: Rect; text: string
  size: number; color: RGB; font: FontKey
}
export type SignatureEdit = { id: string; type: 'signature'; page: number; rect: Rect; png: Uint8Array }
export type Edit = FixTextEdit | AddTextEdit | SignatureEdit
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
