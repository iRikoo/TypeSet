import type { Rect, RGB } from '../types'

/** Median colour of a 2-px ring just outside `rect` (page space) in a rendered RGBA image. */
export function sampleBackground(rgba: Uint8ClampedArray, imgW: number, rect: Rect, scale: number): RGB {
  const imgH = Math.floor(rgba.length / 4 / imgW)
  const x0 = Math.floor(rect.x * scale)
  const y0 = Math.floor(rect.y * scale)
  const x1 = Math.ceil((rect.x + rect.w) * scale)
  const y1 = Math.ceil((rect.y + rect.h) * scale)
  const ch: [number[], number[], number[]] = [[], [], []]
  for (let y = y0 - 2; y < y1 + 2; y++) {
    for (let x = x0 - 2; x < x1 + 2; x++) {
      const inside = x >= x0 && x < x1 && y >= y0 && y < y1
      if (inside || x < 0 || y < 0 || x >= imgW || y >= imgH) continue
      const o = (y * imgW + x) * 4
      const a = rgba[o + 3] / 255
      // Transparent pixels are paper: composite over white.
      for (let c = 0; c < 3; c++) ch[c].push(rgba[o + c] * a + 255 * (1 - a))
    }
  }
  if (!ch[0].length) return [1, 1, 1]
  const median = (v: number[]) => {
    v.sort((a, b) => a - b)
    return v[Math.floor(v.length / 2)] / 255
  }
  return [median(ch[0]), median(ch[1]), median(ch[2])]
}
