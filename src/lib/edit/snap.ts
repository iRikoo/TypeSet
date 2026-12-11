import type { Edit, Word } from '../types'
import { ADD_TEXT_BASELINE } from '../pdf/layout'

export type SnapTargets = { xs: number[]; baselines: number[] }

/** Nearest target within `threshold`, or the value unchanged. */
export function snapValue(value: number, targets: number[], threshold: number): { value: number; target: number | null } {
  let best: number | null = null
  for (const t of targets) if (Math.abs(t - value) <= threshold && (best === null || Math.abs(t - value) < Math.abs(best - value))) best = t
  return best === null ? { value, target: null } : { value: best, target: best }
}

/** Left edges and baselines of the page's text lines plus other text edits, for lining new text up. */
export function snapTargets(words: Word[], edits: Edit[], excludeId: string): SnapTargets {
  const xs = new Set<number>()
  const baselines = new Set<number>()
  const r = (n: number) => Math.round(n * 100) / 100
  for (const w of words) {
    if (w.vertical) continue
    xs.add(r(w.rect.x))
    baselines.add(r(w.baseline))
  }
  for (const e of edits) {
    if (e.id === excludeId) continue
    if (e.type === 'addText') {
      xs.add(r(e.rect.x))
      baselines.add(r(e.rect.y + e.size * ADD_TEXT_BASELINE))
    } else if (e.type === 'fixText') {
      xs.add(r(e.textX ?? e.rect.x))
      baselines.add(r(e.textY ?? e.baseline))
    }
  }
  return { xs: [...xs], baselines: [...baselines] }
}

/** Snap a text anchor (left x, baseline y) to the targets; returns the guides to draw. */
export function snapText(
  x: number, baseline: number, targets: SnapTargets, threshold: number,
): { x: number; baseline: number; guideX: number | null; guideY: number | null } {
  const sx = snapValue(x, targets.xs, threshold)
  const sy = snapValue(baseline, targets.baselines, threshold)
  return { x: sx.value, baseline: sy.value, guideX: sx.target, guideY: sy.target }
}
