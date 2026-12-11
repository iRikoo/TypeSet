import { describe, expect, it } from 'vitest'
import { snapTargets, snapText, snapValue } from '../src/lib/edit/snap'
import type { Edit, Word } from '../src/lib/types'

const word = (x: number, baseline: number, vertical?: boolean): Word =>
  ({ text: 'w', rect: { x, y: baseline - 10, w: 20, h: 12 }, baseline, fontName: 'Helvetica', size: 12, ...(vertical ? { vertical } : {}) })

describe('snap', () => {
  it('snaps to the nearest target within the threshold', () => {
    expect(snapValue(101, [100, 103], 3)).toEqual({ value: 100, target: 100 })
    expect(snapValue(110, [100], 3)).toEqual({ value: 110, target: null })
  })

  it('collects word and edit anchors, skipping sideways words and the moving edit', () => {
    const edits: Edit[] = [
      { id: 'a', type: 'addText', page: 0, rect: { x: 300, y: 100, w: 50, h: 14 }, text: 'x', size: 10, color: [0, 0, 0], font: 'Helvetica' },
      { id: 'me', type: 'addText', page: 0, rect: { x: 400, y: 400, w: 50, h: 14 }, text: 'x', size: 10, color: [0, 0, 0], font: 'Helvetica' },
    ]
    const t = snapTargets([word(72, 142), word(500, 600, true)], edits, 'me')
    expect(t.xs.sort()).toEqual([300, 72])
    expect(t.baselines.sort((a, b) => a - b)).toEqual([109, 142])
  })

  it('snaps x and baseline independently and reports guides', () => {
    const r = snapText(74, 160, { xs: [72], baselines: [142] }, 3)
    expect(r).toEqual({ x: 72, baseline: 160, guideX: 72, guideY: null })
  })
})
