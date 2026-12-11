import type { Word } from '../types'

/** Word whose rect contains the page-space point; the smallest one if several overlap. */
export function hitTestWord(words: Word[], x: number, y: number): Word | null {
  let best: Word | null = null
  for (const w of words) {
    const r = w.rect
    if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue
    if (!best || r.w * r.h < best.rect.w * best.rect.h) best = w
  }
  return best
}
